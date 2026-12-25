export type UserRole = "user" | "admin";

export interface User {
  id: string;
  email: string;
  displayName: string;
  gender?: "male" | "female" | "other" | "not_specified";
  dob?: string;
  phone?: string;
  monthStartDate?: number;
  role: UserRole;
  status?: "active" | "inactive";
  createdAt: string;
  budgetTargets?: {
    needs: number;
    wants: number;
    savings: number;
  };
  hasOnboarded?: boolean;
  lastActiveAt?: string;
  deletedAt?: string | null;
  preferences?: {
    theme?: "light" | "dark" | "system";
    language?: string;
    currency?: string;
    /** The widgets on Home, by id: their order and which are hidden. */
    homeWidgets?: { order: string[]; hidden: string[] };
  };
}

export type AccountType =
  | "bank"
  | "cash"
  | "debt"
  | "investment"
  | "card"
  | "asset";

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  assetType: string;
  balance: number;
  investedAmount?: number;
  initialAmount?: number;
  repaidCapital?: number;
  burnedInterest?: number;
  /** Opening totals before any transaction. Managed by the API only. */
  investedBase?: number | null;
  repaidBase?: number | null;
  interestBase?: number | null;
  minimumBalance?: number;
  maxLimit?: number;
  currency: string;
  valuationAdjustment?: number;
  institutionName?: string;
  excludeFromAnalytics?: boolean;
  isClosed?: boolean;
  lastSyncedAt: string;
  deletedAt?: string | null;
}

export interface FinancialGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  startDate: string;
  category: string;
  icon?: string;
  initialAmount?: number;
  createdAt?: string;
  deletedAt?: string | null;
}

export type CategoryParentType = "needs" | "wants" | "savings" | "income";

export interface Category {
  id: string;
  userId: string;
  name: string;
  color: string;
  type?: "expense" | "income";
  parentType?: CategoryParentType;
  /** One of the icon ids in the web app; without it the name decides. */
  icon?: string;
  deletedAt?: string | null;
}

export interface AssetClass {
  id: string;
  userId: string;
  name: string;
  color: string;
  deletedAt?: string | null;
}

export type TransactionStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "pending_confirmation"
  | "completed";
export type TransactionType = "income" | "expense" | "transfer";
export type TransactionFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  toAccountId?: string; // For transfers
  amount: number;
  interestAmount?: number;
  date: string;
  description: string;
  category: string;
  type: TransactionType;
  status: TransactionStatus;
  metadata?: {
    originalInstitutionDescription?: string;
    isCashWithdrawal?: boolean;
    isBalanceSync?: boolean;
    [key: string]: unknown;
  };
  isAutomated?: boolean;
  frequency?: TransactionFrequency;
  recurringCount?: string | number;
  balanceAfter?: number;
  toBalanceAfter?: number;
  deletedAt?: string | null;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers24h: number;
  totalAssetsTracked: number;
  systemHealth: string;
  recentActivities: (ActivityLog & { id: string | number; time?: string })[];
  userGrowth: {
    day: string;
    count: number;
  }[];
}

export type ActivityType =
  | "create"
  | "update"
  | "delete"
  | "login"
  | "signup"
  | "import"
  | "export";

export interface ActivityLog {
  userId: string;
  userEmail: string;
  userName: string;
  action: ActivityType;
  entityType: string; // e.g., 'transaction', 'account', 'user'
  entityId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  previousState?: unknown;
  newState?: unknown;
  timestamp: string;
}
export interface Expiry {
  id: string;
  userId: string;
  name: string;
  type: "policy" | "document" | "other";
  expiryDate: string;
  renewalAmount: number;
  metadata?: Record<string, unknown>;
  createdAt: string;
  deletedAt?: string | null;
}

export interface YearlyExpense {
  id: string;
  userId: string;
  title: string;
  yearlyAmount: number;
  month?: number | null;
  accountId: string;
  accountName?: string;
  createdAt: string;
  deletedAt?: string | null;
}

export interface UserSession {
  id: string; // Public session id, not the token
  userId: string;
  /** Only stored on the server; never sent to the app. */
  token?: string;
  isCurrent?: boolean;
  expiresAt: string;
  createdAt: string;
  lastActiveAt: string;
  userAgent?: string;
  ipAddress?: string;
  isPWA?: boolean;
  userName?: string;
}

export interface StrategyEntry {
  id: string;
  amount: string;
  isMonthly?: boolean;
  description: string;
  categoryId?: string;
  categoryName?: string;
  parentType?: CategoryParentType;
  type: "income" | "outflow" | "transfer";
  accountId: string;
  accountName: string;
  toAccountId?: string;
  toAccountName?: string;
}

export interface BudgetStrategy {
  userId: string;
  basis?: "monthly" | "yearly";
  protocol: { needs: number; wants: number; savings: number };
  entries: StrategyEntry[];
  updatedAt?: string;
}

export interface StrategyResult {
  surplus: number;
  adherence: number;
  efficiency: number;
  suggestions: string[];
}

export interface SimAccount {
  id: string;
  name: string;
  balance: number;
}

export interface SimExpense {
  id: string;
  name: string;
  amount: number;
  accountId: string;
  isPaid: boolean;
}

export interface Simulation {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  accounts: SimAccount[];
  expenses: SimExpense[];
  status?: "ongoing" | "completed";
  deletedAt?: string | null;
}

export interface BatchSyncAccountItem {
  accountId: string;
  balance: number;
}

export interface BatchSyncAccountsDto {
  accounts: BatchSyncAccountItem[];
  note?: string;
  timestamp?: string;
}

export interface AccountSnapshotItem {
  accountId: string;
  accountName: string;
  type: AccountType;
  previousBalance: number;
  balance: number;
  delta: number;
}

export interface WealthSnapshot {
  id: string;
  userId: string;
  date: string;
  netWorth: number;
  previousNetWorth?: number;
  netWorthDelta?: number;
  totalAssets: number;
  totalLiabilities: number;
  liquidCapital?: number;
  investedCapital?: number;
  accountSnapshots: AccountSnapshotItem[];
  note?: string;
  createdAt: string;
}

export interface LeakageAlert {
  id: string;
  type: "warning" | "opportunity" | "achievement";
  title: string;
  message: string;
  impactAmount?: number;
}

export interface MonthlyDebrief {
  period: string;
  netWorth: number;
  netWorthDelta: number;
  percentageDelta: number;
  inflow?: number;
  outflow?: number;
  netCashFlow?: number;
  savingsRate?: number;
  topGainer?: {
    accountId: string;
    accountName: string;
    delta: number;
    type: string;
  } | null;
  topLeak?: {
    accountId: string;
    accountName: string;
    delta: number;
    type: string;
  } | null;
  allocation?: {
    liquid: number;
    invested: number;
    debt: number;
  };
  alerts?: LeakageAlert[];
  insight: string;
  hasSufficientData: boolean;
}

export type VaultCategory =
  | "bank"
  | "email"
  | "social"
  | "app"
  | "work"
  | "utility"
  | "other";

export interface VaultSettings {
  userId: string;
  vaultSalt: string;
  passwordVerifier: string;
  verifierIv: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultItem {
  id: string;
  userId: string;
  title: string;
  category: VaultCategory;
  websiteUrl?: string;
  encryptedUsername: string;
  encryptedPassword: string;
  iv: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SetupVaultDto {
  vaultSalt: string;
  passwordVerifier: string;
  verifierIv: string;
}

export interface CreateVaultItemDto {
  title: string;
  category: VaultCategory;
  websiteUrl?: string;
  encryptedUsername: string;
  encryptedPassword: string;
  iv: string;
  notes?: string;
}

export interface UpdateVaultItemDto {
  title?: string;
  category?: VaultCategory;
  websiteUrl?: string;
  encryptedUsername?: string;
  encryptedPassword?: string;
  iv?: string;
  notes?: string;
}
