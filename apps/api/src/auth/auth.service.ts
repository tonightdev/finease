import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { ActivityType, UserSession } from '@repo/types';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { SignupDto, LoginDto, ResetPasswordDto } from './dto/auth.dto';
import { ActivityLogService } from '../common/services/activity-log.service';
import type { JwtPayload } from '../common/interfaces/request.interface';
import { AuthGuard } from '../common/guards/auth.guard';
import { parseText } from '../common/validation';
import { commitInParts } from '../common/database';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
/** bcrypt ignores everything after 72 bytes, so longer ones are refused. */
const MAX_PASSWORD_BYTES = 72;

/** Compared when an email is unknown, so the answer takes equally long. */
const NO_PASSWORD = bcrypt.hashSync(randomUUID(), 10);

/** Public name for a session, so the token itself never leaves the server. */
const sessionId = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

function assertNewPassword(password: unknown): asserts password is string {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new BadRequestException(
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    );
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    throw new BadRequestException('Password is too long');
  }
}

interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  password: string;
  gender?: string;
  dob?: string;
  role: string;
  status?: string;
  userType?: string;
  createdAt: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly collectionName = 'users';
  private readonly sessionsCollection = 'sessions';

  constructor(
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly jwtService: JwtService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private get collection() {
    return this.firebaseAdmin.getFirestore().collection(this.collectionName);
  }

  private get sessionCollection() {
    return this.firebaseAdmin
      .getFirestore()
      .collection(this.sessionsCollection);
  }

  /**
   * Finds a user by email. New emails are saved in lower case; older ones may
   * not be, so the address is also tried exactly as typed.
   */
  private async findUserByEmail(email: unknown) {
    if (typeof email !== 'string' || !email.trim()) return undefined;
    const typed = email.trim();
    const found = await Promise.all(
      [...new Set([typed, typed.toLowerCase()])].map((candidate) =>
        this.collection.where('email', '==', candidate).get(),
      ),
    );
    return found.find((result) => result.docs[0])?.docs[0];
  }

  /** The random id keeps tokens unique when issued in the same second. */
  private issueToken(payload: JwtPayload): string {
    return this.jwtService.sign(payload, { jwtid: randomUUID() });
  }

  private assertActive(user: { deletedAt?: string | null; status?: string }) {
    if (user.deletedAt) {
      throw new UnauthorizedException('Identity has been terminated');
    }
    if (user.status === 'inactive') {
      throw new UnauthorizedException('This account has been deactivated');
    }
  }

  /** Signs a user out everywhere, including this server's session cache. */
  async revokeAllSessions(userId: string): Promise<void> {
    const sessions = await this.sessionCollection
      .where('userId', '==', userId)
      .get();
    await commitInParts(
      this.firebaseAdmin.getFirestore(),
      sessions.docs,
      (batch, doc) => batch.delete(doc.ref),
    );
    sessions.docs.forEach((doc) => {
      AuthGuard.invalidate(doc.id);
      AuthGuard.invalidate(doc.data().token as string | undefined);
    });
  }

  async signup(
    data: SignupDto,
    metadata?: { userAgent?: string; ipAddress?: string },
  ) {
    const { password, gender, dob, isPWA } = data;
    const name = parseText(data.name, 'Name', 100);
    const email = parseText(data.email, 'Email', 254).toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      throw new BadRequestException('Please enter a valid email address');
    }
    assertNewPassword(password);

    // Check if user exists
    if (await this.findUserByEmail(data.email)) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user in Firestore
    const userRef = this.collection.doc();
    const newUser = {
      id: userRef.id,
      email,
      displayName: name,
      password: hashedPassword, // Store hashed password
      gender: gender ?? null,
      dob: dob ?? null,
      role: 'user',
      hasOnboarded: false,
      createdAt: new Date().toISOString(),
      deletedAt: null,
    };

    await userRef.set(newUser);

    // Generate token
    const token = this.issueToken({
      uid: userRef.id,
      email,
      role: newUser.role,
    });

    // Store session in DB
    await this.createSession(userRef.id, token, {
      ...metadata,
      isPWA,
      userName: name,
    });

    // Log activity
    await this.activityLogService.logActivity({
      userId: userRef.id,
      action: 'signup' as ActivityType,
      entityType: 'user',
      entityId: userRef.id,
      description: `New user signed up: ${name}`,
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _, ...userProfile } = newUser;
    return { user: userProfile, token };
  }

  async login(
    data: LoginDto,
    metadata?: { userAgent?: string; ipAddress?: string },
  ) {
    const { email, password, isPWA } = data;

    if (typeof password !== 'string' || !password) {
      throw new UnauthorizedException('Email and password are required');
    }
    const userDoc = await this.findUserByEmail(email);
    if (!userDoc) {
      await bcrypt.compare(password, NO_PASSWORD);
      throw new UnauthorizedException('Invalid credentials');
    }

    const userData = userDoc.data() as StoredUser & {
      deletedAt?: string | null;
    };
    const isPasswordValid = await bcrypt.compare(password, userData.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }
    this.assertActive(userData);

    // Correctly determine role from available fields
    const role: string = userData.role || 'user';

    const token = this.issueToken({
      uid: userDoc.id,
      email: userData.email,
      role: role,
    });

    await Promise.all([
      userDoc.ref.update({ lastActiveAt: new Date().toISOString() }),
      this.createSession(userDoc.id, token, {
        ...metadata,
        isPWA,
        userName: userData.displayName,
      }),
    ]);

    // Log activity
    await this.activityLogService.logActivity({
      userId: userDoc.id,
      action: 'login' as ActivityType,
      entityType: 'user',
      entityId: userDoc.id,
      description: `User logged in: ${userData.displayName}`,
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _pw, id: _id, ...userProfile } = userData;
    return { user: { id: userDoc.id, ...userProfile }, token };
  }

  async resetPassword(data: ResetPasswordDto) {
    const { email, currentPassword, newPassword } = data;

    if (typeof currentPassword !== 'string' || !currentPassword) {
      throw new UnauthorizedException(
        'Current password is required to change password.',
      );
    }
    assertNewPassword(newPassword);

    const userDoc = await this.findUserByEmail(email);
    if (!userDoc) {
      await bcrypt.compare(currentPassword, NO_PASSWORD);
      throw new UnauthorizedException('Invalid credentials');
    }

    const userData = userDoc.data() as StoredUser;
    const isCurrentValid = await bcrypt.compare(
      currentPassword,
      userData.password,
    );
    if (!isCurrentValid) {
      // Same words as an unknown email, so neither can be told apart.
      throw new UnauthorizedException('Invalid credentials');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await userDoc.ref.update({
      password: hashedPassword,
      updatedAt: new Date().toISOString(),
    });

    // Anyone signed in with the old password is signed out.
    await this.revokeAllSessions(userDoc.id);

    // Log activity
    await this.activityLogService.logActivity({
      userId: userDoc.id,
      action: 'update' as ActivityType,
      entityType: 'user',
      entityId: userDoc.id,
      description: `User changed their password`,
    });

    return { message: 'Password updated successfully. Please log in again.' };
  }

  async generateTokenForUser(
    uid: string,
    metadata?: {
      userAgent?: string;
      ipAddress?: string;
      isPWA?: boolean;
      userName?: string;
    },
  ) {
    const doc = await this.collection.doc(uid).get();
    if (!doc.exists) throw new ConflictException('User not found');
    const userData = doc.data() as StoredUser;

    const token = this.issueToken({
      uid: doc.id,
      email: userData.email,
      role: userData.role || 'user',
    });

    // Store session in DB
    await this.createSession(doc.id, token, {
      ...metadata,
      userName: userData.displayName,
    });

    return token;
  }

  private async createSession(
    userId: string,
    token: string,
    metadata?: {
      userAgent?: string;
      ipAddress?: string;
      isPWA?: boolean;
      userName?: string;
    },
  ): Promise<void> {
    const expiresAt = new Date();
    expiresAt.setFullYear(expiresAt.getFullYear() + 10); // 10 years session persistence (permanent login)

    await this.sessionCollection.doc(token).set({
      userId,
      token,
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      userAgent: metadata?.userAgent || null,
      ipAddress: metadata?.ipAddress || null,
      isPWA: metadata?.isPWA || false,
      userName: metadata?.userName || null,
    });
  }

  async refreshToken(
    oldToken: string,
    metadata?: {
      userAgent?: string;
      ipAddress?: string;
      isPWA?: boolean;
    },
  ) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new UnauthorizedException('JWT_SECRET configuration missing');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(oldToken, {
        secret,
        ignoreExpiration: true,
      });
    } catch {
      throw new UnauthorizedException('Invalid or unparseable token');
    }

    if (!payload?.uid) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const [userDoc, savedSession, copies] = await Promise.all([
      this.collection.doc(payload.uid).get(),
      this.sessionCollection.doc(oldToken).get(),
      // Older app versions saved sessions under another name.
      this.sessionCollection.where('token', '==', oldToken).get(),
    ]);
    if (!userDoc.exists) {
      throw new UnauthorizedException('User not found');
    }

    const userData = userDoc.data() as StoredUser & {
      deletedAt?: string | null;
      role?: string;
    };
    this.assertActive(userData);

    const oldSession = savedSession.exists ? savedSession : copies.docs[0];
    if (!oldSession) {
      throw new UnauthorizedException(
        'Session has been revoked. Please log in again.',
      );
    }
    const oldSessionData = oldSession.data();

    const role: string = userData.role || payload.role || 'user';

    const newToken = this.issueToken({
      uid: userDoc.id,
      email: userData.email,
      role: role,
    });

    const isPWA =
      metadata?.isPWA ??
      (typeof oldSessionData?.['isPWA'] === 'boolean'
        ? oldSessionData['isPWA']
        : false);

    // The new session is saved before the old one ends. The other way round, a
    // failure in between would sign the person out.
    await this.createSession(userDoc.id, newToken, {
      userAgent: metadata?.userAgent,
      ipAddress: metadata?.ipAddress,
      isPWA,
      userName: userData.displayName,
    });

    AuthGuard.invalidate(oldToken);
    const oldRefs = new Map(
      [oldSession, ...copies.docs].map((doc) => [doc.id, doc.ref]),
    );
    await Promise.all([
      userDoc.ref.update({ lastActiveAt: new Date().toISOString() }),
      ...[...oldRefs.values()].map((ref) => ref.delete()),
    ]).catch((error: unknown) =>
      this.logger.warn(`Old session not cleaned up: ${String(error)}`),
    );

    // Log activity
    await this.activityLogService.logActivity({
      userId: userDoc.id,
      action: 'login' as ActivityType,
      entityType: 'user',
      entityId: userDoc.id,
      description: `Session auto-refreshed: ${userData.displayName}`,
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _pw, id: _id, ...userProfile } = userData;
    return { user: { id: userDoc.id, ...userProfile }, token: newToken };
  }

  async logout(token: string): Promise<void> {
    AuthGuard.invalidate(token);
    const sessions = this.sessionCollection;
    // A failure is reported, so nobody believes a session ended that did not.
    const [, copies] = await Promise.all([
      sessions.doc(token).delete(),
      sessions.where('token', '==', token).get(),
    ]);
    await Promise.all(copies.docs.map((doc) => doc.ref.delete()));
  }

  async getSessionsForUser(
    userId: string,
    currentToken?: string,
  ): Promise<UserSession[]> {
    const snapshot = await this.sessionCollection
      .where('userId', '==', userId)
      .get();
    const now = Date.now();
    return snapshot.docs
      .map((doc) => {
        const { token, ...session } = doc.data() as UserSession;
        const value = token || doc.id;
        return {
          ...session,
          id: sessionId(value),
          isCurrent: value === currentToken,
        };
      })
      .filter((s) => {
        if (!s.expiresAt) return true;
        return new Date(s.expiresAt).getTime() > now;
      });
  }

  /** `targetToken` is what app versions before session ids still send. */
  async revokeSession(userId: string, id?: string, targetToken?: string) {
    const wanted = id || (targetToken ? sessionId(targetToken) : '');
    const sessions = await this.sessionCollection
      .where('userId', '==', userId)
      .get();
    const matches = sessions.docs.filter((doc) => {
      const value = (doc.data().token as string | undefined) || doc.id;
      return sessionId(value) === wanted;
    });
    if (matches.length === 0) {
      throw new NotFoundException('Session not found');
    }
    await Promise.all(
      matches.map((doc) => {
        AuthGuard.invalidate(doc.id);
        AuthGuard.invalidate(doc.data().token as string | undefined);
        return doc.ref.delete();
      }),
    );

    // Log activity
    await this.activityLogService.logActivity({
      userId,
      action: 'delete' as ActivityType,
      entityType: 'session',
      entityId: userId,
      description: `User revoked an active session`,
    });

    return { message: 'Session revoked successfully' };
  }

  async revokeOtherSessions(userId: string, currentToken: string) {
    const snapshot = await this.sessionCollection
      .where('userId', '==', userId)
      .get();

    const others = snapshot.docs.filter((doc) => {
      const value = (doc.data().token as string | undefined) || doc.id;
      return doc.id !== currentToken && value !== currentToken;
    });
    others.forEach((doc) => {
      AuthGuard.invalidate(doc.id);
      AuthGuard.invalidate(doc.data().token as string | undefined);
    });
    const count = others.length;

    if (count > 0) {
      await commitInParts(
        this.firebaseAdmin.getFirestore(),
        others,
        (batch, doc) => batch.delete(doc.ref),
      );

      // Log activity
      await this.activityLogService.logActivity({
        userId,
        action: 'delete' as ActivityType,
        entityType: 'session',
        entityId: userId,
        description: `User revoked all other active sessions (${count} sessions)`,
      });
    }

    return { message: `Revoked ${count} other sessions successfully`, count };
  }
}
