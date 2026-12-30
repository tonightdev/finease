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
    /** Own yearly price rises in percent; the official rate when not set. */
    inflation?: number | null;
    /** The health cover someone aims for. */
    healthCoverTarget?: number;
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
  /** Loans only: yearly interest in percent, and the monthly payment. */
  interestRate?: number | null;
  emi?: number | null;
  /** Day of the month, 1 to 31. Each EMI is counted on this day. */
  emiDay?: number | null;
  /** The loan day by day; null while the rate, EMI or EMI day is missing. */
  loan?: LoanSchedule | null;
  currency: string;
  valuationAdjustment?: number;
  institutionName?: string;
  excludeFromAnalytics?: boolean;
  isClosed?: boolean;
  lastSyncedAt: string;
  deletedAt?: string | null;
}

/** Something that happened to a loan besides its normal EMIs. */
export interface LoanChange {
  id: string;
  /** YYYY-MM-DD. On an EMI date it counts after that EMI. */
  date: string;
  /** A new yearly rate, a new EMI, or a part payment. */
  kind: "rate" | "emi" | "payment";
  value: number;
}

/**
 * Where a loan starts and what changed since. Every balance follows from this,
 * so nothing is ever counted twice. Days are written as YYYY-MM-DD.
 */
export interface LoanSchedule {
  /** The figures below are those at the end of this day. */
  from: string;
  left: number;
  repaid: number;
  interest: number;
  rate: number;
  emi: number;
  /** Day of the month, 1 to 31. */
  day: number;
  /** The first due date after `from`. */
  first: string;
  /** The first full EMI; before it only the interest is due. */
  fullFrom: string;
  /** Interest by the day, as most banks do; otherwise a twelfth each month. */
  daily: boolean;
  /** Worked out from the day the loan was paid out. */
  fromStart: boolean;
  /** The last EMI counted before `from` was moved to a later day. */
  lastCounted?: string | null;
  changes: LoanChange[];
}

/** Loan details the form sends along with the amounts of the account. */
export interface LoanTerms {
  /** The day the loan was paid out; null when the amounts are entered. */
  start?: string | null;
  firstEmi?: string | null;
  daily?: boolean;
  /** From when a changed rate or EMI counts. */
  applyFrom?: string;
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
  /** Insurance only: what the policy pays out. */
  cover?: { kind: "term" | "life" | "health"; amount: number } | null;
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

/** Money given to or taken from a person. Not part of net worth. */
export interface Lending {
  id: string;
  userId: string;
  person: string;
  direction: "lent" | "borrowed";
  amount: number;
  /** Paid back so far. Settled once it equals the amount. */
  returned: number;
  date: string;
  dueDate?: string | null;
  note?: string;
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
  /** Makes a monthly outflow a bill: the day of the month it is due. */
  dueDay?: number | null;
  /** The last month it was marked as paid, as "2026-12". */
  paidFor?: string | null;
  /** The loan this is the EMI of. The amount then follows the loan. */
  loanId?: string | null;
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
