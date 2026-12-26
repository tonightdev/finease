import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Get,
  Delete,
  Put,
  Req,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../common/guards/auth.guard';
import { GoalService } from './goal.service';
import { AccountsService, type AccountInput } from './accounts.service';
import { TransactionsService } from './transactions.service';
import { CategoriesService } from './categories.service';
import { AssetClassesService } from './asset-classes.service';
import { ExpiriesService } from './expiries.service';
import { StrategyService } from './strategy.service';
import { SimulationsService } from './simulations.service';
import type {
  FinancialGoal,
  Transaction,
  LoanChange,
  Category,
  AssetClass,
  Expiry,
  BudgetStrategy,
  StrategyEntry,
  Simulation,
  YearlyExpense,
  BatchSyncAccountsDto,
  Lending,
} from '@repo/types';
import { LendingsService } from './lendings.service';
import { YearlyExpensesService } from './yearly-expenses.service';
import { UsersService } from '../common/services/users.service';
import type { RequestWithUser } from '../common/interfaces/request.interface';

@ApiTags('Finance')
@ApiBearerAuth('bearer')
@Controller('finance')
@UseGuards(AuthGuard)
export class FinanceController {
  constructor(
    private readonly goalService: GoalService,
    private readonly accountsService: AccountsService,
    private readonly transactionsService: TransactionsService,
    private readonly categoriesService: CategoriesService,
    private readonly assetClassesService: AssetClassesService,
    private readonly usersService: UsersService,
    private readonly expiriesService: ExpiriesService,
    private readonly strategyService: StrategyService,
    private readonly simulationsService: SimulationsService,
    private readonly yearlyExpensesService: YearlyExpensesService,
    private readonly lendingsService: LendingsService,
  ) {}

  // --- Profile ---

  @ApiOperation({ summary: 'Get current user profile metadata' })
  @Get('profile')
  getProfile(@Req() req: RequestWithUser) {
    return this.usersService.findOne(req.user.uid);
  }

  @ApiOperation({ summary: 'Update user profile details' })
  @Put('profile')
  updateProfile(
    @Req() req: RequestWithUser,
    @Body() data: Record<string, any>,
  ) {
    return this.usersService.updateOwnProfile(req.user.uid, data);
  }

  // --- Simulations ---

  @ApiOperation({ summary: 'List all simulations' })
  @Get('simulations')
  findAllSimulations(@Req() req: RequestWithUser) {
    return this.simulationsService.findAll(req.user.uid);
  }

  @ApiOperation({ summary: 'Create a simulation' })
  @Post('simulations')
  createSimulation(
    @Req() req: RequestWithUser,
    @Body() plan: Partial<Simulation>,
  ) {
    return this.simulationsService.create({ ...plan, userId: req.user.uid });
  }

  @ApiOperation({ summary: 'Update a simulation' })
  @Put('simulations/:id')
  updateSimulation(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() plan: Partial<Simulation>,
  ) {
    return this.simulationsService.update(id, plan, req.user.uid);
  }

  @ApiOperation({ summary: 'Delete a simulation' })
  @Delete('simulations/:id')
  removeSimulation(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Query('hard') hard: string,
  ) {
    return this.simulationsService.remove(id, hard === 'true', req.user.uid);
  }

  // --- Accounts ---

  @ApiOperation({ summary: 'List all financial accounts for user' })
  @Get('accounts')
  findAllAccounts(@Req() req: RequestWithUser) {
    return this.accountsService.findAll(req.user.uid);
  }

  @ApiOperation({ summary: 'Create a new financial account' })
  @Post('accounts')
  createAccount(@Req() req: RequestWithUser, @Body() account: AccountInput) {
    return this.accountsService.create({ ...account, userId: req.user.uid });
  }

  @ApiOperation({ summary: 'Update an existing account' })
  @Put('accounts/:id')
  updateAccount(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() account: AccountInput,
  ) {
    return this.accountsService.update(id, account, req.user.uid);
  }

  @ApiOperation({ summary: 'Delete a financial account' })
  @Delete('accounts/:id')
  removeAccount(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.accountsService.remove(id, req.user.uid);
  }

  @ApiOperation({ summary: 'Add a part payment, rate or EMI to a loan' })
  @Post('accounts/:id/loan-changes')
  addLoanChange(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() change: Partial<LoanChange>,
  ) {
    return this.accountsService.addLoanChange(id, change, req.user.uid);
  }

  @ApiOperation({ summary: 'Remove a change from a loan' })
  @Delete('accounts/:id/loan-changes/:changeId')
  removeLoanChange(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Param('changeId') changeId: string,
  ) {
    return this.accountsService.removeLoanChange(id, changeId, req.user.uid);
  }

  @ApiOperation({
    summary: 'Batch sync account balances (monthly update)',
  })
  @Post('accounts/batch-sync')
  batchSyncAccounts(
    @Req() req: RequestWithUser,
    @Body() dto: BatchSyncAccountsDto,
  ) {
    return this.accountsService.batchSync(req.user.uid, dto);
  }

  @ApiOperation({ summary: 'Get historical wealth snapshots' })
  @Get('snapshots')
  getSnapshots(@Req() req: RequestWithUser, @Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 12;
    return this.accountsService.getSnapshots(
      req.user.uid,
      Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 120) : 12,
    );
  }

  @ApiOperation({ summary: 'Delete a wealth pulse snapshot entry' })
  @Delete('snapshots/:id')
  deleteSnapshot(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.accountsService.deleteSnapshot(req.user.uid, id);
  }

  @ApiOperation({ summary: 'Update a wealth pulse snapshot entry' })
  @Put('snapshots/:id')
  updateSnapshot(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: { note?: string; accountBalances?: Record<string, number> },
  ) {
    return this.accountsService.updateSnapshot(req.user.uid, id, dto);
  }

  @ApiOperation({
    summary: 'Get monthly growth debrief & intelligence summary',
  })
  @Get('debrief')
  getMonthlyDebrief(@Req() req: RequestWithUser) {
    return this.accountsService.getMonthlyDebrief(req.user.uid);
  }

  @ApiOperation({
    summary: 'Get scheduled monthly update cadence and next review date',
  })
  @Get('pulse-schedule')
  getPulseSchedule(@Req() req: RequestWithUser) {
    return this.accountsService.getPulseSchedule(req.user.uid);
  }

  @ApiOperation({
    summary: 'Update scheduled monthly update cadence and payday anchor',
  })
  @Put('pulse-schedule')
  updatePulseSchedule(
    @Req() req: RequestWithUser,
    @Body() body: { cadence?: string; targetDay?: number },
  ) {
    return this.accountsService.updatePulseSchedule(req.user.uid, body);
  }

  // --- Transactions ---

  @ApiOperation({ summary: 'List all transactions for user' })
  @Get('transactions')
  findAllTransactions(
    @Req() req: RequestWithUser,
    @Query('limit') limit?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : undefined;
    return this.transactionsService.findAll(req.user.uid, {
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
      from,
      to,
    });
  }

  @ApiOperation({ summary: 'Create a new transaction' })
  @Post('transactions')
  createTransaction(
    @Req() req: RequestWithUser,
    @Body() transaction: Partial<Transaction>,
  ) {
    return this.transactionsService.create({
      ...transaction,
      userId: req.user.uid,
    });
  }

  @ApiOperation({ summary: 'Update an existing transaction' })
  @Put('transactions/:id')
  updateTransaction(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() transaction: Partial<Transaction>,
  ) {
    return this.transactionsService.update(id, transaction, req.user.uid);
  }

  @ApiOperation({ summary: 'Delete a transaction' })
  @Delete('transactions/:id')
  removeTransaction(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.transactionsService.remove(id, req.user.uid);
  }

  @ApiOperation({ summary: 'Confirm a pending automated transaction' })
  @Post('transactions/:id/confirm')
  confirmTransaction(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.transactionsService.confirm(id, req.user.uid);
  }

  @ApiOperation({
    summary: 'Recalculate all balances for the user (Repair Tool)',
  })
  @Post('recalculate')
  recalculateAll(@Req() req: RequestWithUser) {
    return this.transactionsService.recalculateAllForUser(req.user.uid);
  }

  // --- Goals ---

  @ApiOperation({ summary: 'List all financial goals for user' })
  @Get('goals')
  findAllGoals(@Req() req: RequestWithUser) {
    return this.goalService.findAll(req.user.uid);
  }

  @ApiOperation({ summary: 'Create a new financial goal' })
  @Post('goals')
  createGoal(
    @Req() req: RequestWithUser,
    @Body() goal: Partial<FinancialGoal>,
  ) {
    return this.goalService.create({ ...goal, userId: req.user.uid });
  }

  @ApiOperation({ summary: 'Update an existing goal' })
  @Put('goals/:id')
  updateGoal(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() goal: Partial<FinancialGoal>,
  ) {
    return this.goalService.update(id, goal, req.user.uid);
  }

  @ApiOperation({ summary: 'Delete a financial goal' })
  @Delete('goals/:id')
  removeGoal(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Query('hard') hard: string,
  ) {
    return this.goalService.remove(id, hard === 'true', req.user.uid);
  }

  // --- Categories ---

  @ApiOperation({ summary: 'List all categories for user' })
  @Get('categories')
  findAllCategories(@Req() req: RequestWithUser) {
    return this.categoriesService.findAll(req.user.uid);
  }

  @ApiOperation({ summary: 'Create a new expense category' })
  @Post('categories')
  createCategory(
    @Req() req: RequestWithUser,
    @Body() category: Partial<Category>,
  ) {
    return this.categoriesService.create({ ...category, userId: req.user.uid });
  }

  @ApiOperation({ summary: 'Update an existing category' })
  @Put('categories/:id')
  updateCategory(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() category: Partial<Category>,
  ) {
    return this.categoriesService.update(id, category, req.user.uid);
  }

  @ApiOperation({ summary: 'Delete a category' })
  @Delete('categories/:id')
  removeCategory(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.categoriesService.remove(id, req.user.uid);
  }

  // --- Asset Classes ---

  @ApiOperation({ summary: 'List all asset classes for user' })
  @Get('asset-classes')
  findAllAssetClasses(@Req() req: RequestWithUser) {
    return this.assetClassesService.findAll(req.user.uid);
  }

  @ApiOperation({ summary: 'Create a new asset class' })
  @Post('asset-classes')
  createAssetClass(
    @Req() req: RequestWithUser,
    @Body() assetClass: Partial<AssetClass>,
  ) {
    return this.assetClassesService.create({
      ...assetClass,
      userId: req.user.uid,
    });
  }

  @ApiOperation({ summary: 'Update an asset class' })
  @Put('asset-classes/:id')
  updateAssetClass(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() assetClass: Partial<AssetClass>,
  ) {
    return this.assetClassesService.update(id, assetClass, req.user.uid);
  }

  @ApiOperation({ summary: 'Delete an asset class' })
  @Delete('asset-classes/:id')
  removeAssetClass(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.assetClassesService.remove(id, req.user.uid);
  }

  // --- Reminders ---

  @ApiOperation({ summary: 'List all expiries for user' })
  @Get('expiries')
  findAllExpiries(@Req() req: RequestWithUser) {
    return this.expiriesService.getExpiries(req.user.uid);
  }

  @ApiOperation({ summary: 'List all archived expiries for user' })
  @Get('expiries/archived')
  findAllArchivedExpiries(@Req() req: RequestWithUser) {
    return this.expiriesService.getArchivedExpiries(req.user.uid);
  }

  @ApiOperation({ summary: 'Create a new expiry' })
  @Post('expiries')
  createExpiry(@Req() req: RequestWithUser, @Body() data: Partial<Expiry>) {
    return this.expiriesService.createExpiry(req.user.uid, data);
  }

  @ApiOperation({ summary: 'Update an existing expiry' })
  @Put('expiries/:id')
  updateExpiry(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() data: Partial<Expiry>,
  ) {
    return this.expiriesService.updateExpiry(req.user.uid, id, data);
  }

  @ApiOperation({ summary: 'Delete an expiry' })
  @Delete('expiries/:id')
  removeExpiry(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Query('hard') hard: string,
  ) {
    return this.expiriesService.deleteExpiry(req.user.uid, id, hard === 'true');
  }

  // --- Strategy ---

  @ApiOperation({ summary: 'Get persistent budget strategy for user' })
  @Get('strategy')
  getStrategy(@Req() req: RequestWithUser) {
    return this.strategyService.getStrategy(req.user.uid);
  }

  @ApiOperation({ summary: 'Save budget strategy state' })
  @Post('strategy')
  saveStrategy(
    @Req() req: RequestWithUser,
    @Body() data: Partial<BudgetStrategy>,
  ) {
    return this.strategyService.saveStrategy(req.user.uid, data);
  }

  @ApiOperation({ summary: 'Add a strategy entry' })
  @Post('strategy/entries')
  addStrategyEntry(@Req() req: RequestWithUser, @Body() entry: StrategyEntry) {
    return this.strategyService.addEntry(req.user.uid, entry);
  }

  @ApiOperation({ summary: 'Update a strategy entry' })
  @Put('strategy/entries/:id')
  updateStrategyEntry(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() data: Partial<StrategyEntry>,
  ) {
    return this.strategyService.updateEntry(req.user.uid, id, data);
  }

  @ApiOperation({ summary: 'Remove a strategy entry' })
  @Delete('strategy/entries/:id')
  removeStrategyEntry(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.strategyService.removeEntry(req.user.uid, id);
  }

  // --- Yearly Expenses ---

  @ApiOperation({ summary: 'List all annual commitments (Yearly Expenses)' })
  @Get('yearly-expenses')
  findAllYearlyExpenses(@Req() req: RequestWithUser) {
    return this.yearlyExpensesService.findAll(req.user.uid);
  }

  @ApiOperation({ summary: 'Create a new annual commitment' })
  @Post('yearly-expenses')
  createYearlyExpense(
    @Req() req: RequestWithUser,
    @Body() data: Partial<YearlyExpense>,
  ) {
    return this.yearlyExpensesService.create(req.user.uid, data);
  }

  @ApiOperation({ summary: 'Update an existing annual commitment' })
  @Put('yearly-expenses/:id')
  updateYearlyExpense(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() data: Partial<YearlyExpense>,
  ) {
    return this.yearlyExpensesService.update(req.user.uid, id, data);
  }

  @ApiOperation({ summary: 'Delete an annual commitment' })
  @Delete('yearly-expenses/:id')
  removeYearlyExpense(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Query('hard') hard: string,
  ) {
    return this.yearlyExpensesService.remove(req.user.uid, id, hard === 'true');
  }

  // --- Lent and borrowed ---

  @ApiOperation({ summary: 'List money lent to and borrowed from people' })
  @Get('lendings')
  findAllLendings(@Req() req: RequestWithUser) {
    return this.lendingsService.findAll(req.user.uid);
  }

  @ApiOperation({ summary: 'Add money lent or borrowed' })
  @Post('lendings')
  createLending(@Req() req: RequestWithUser, @Body() data: Partial<Lending>) {
    return this.lendingsService.create(req.user.uid, data);
  }

  @ApiOperation({ summary: 'Change an entry or record what was paid back' })
  @Put('lendings/:id')
  updateLending(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() data: Partial<Lending>,
  ) {
    return this.lendingsService.update(req.user.uid, id, data);
  }

  @ApiOperation({ summary: 'Delete an entry' })
  @Delete('lendings/:id')
  removeLending(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.lendingsService.remove(req.user.uid, id);
  }
}
