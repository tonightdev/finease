import React, { useState, useEffect } from "react";
import { User, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/store";
import { fetchStrategy, saveStrategy } from "@/store/slices/strategiesSlice";
import { useAuth } from "@/components/auth/AuthProvider";
import { PLAN_COLORS } from "@/lib/colors";
import { Input } from "@/components/ui/Input";
import { DateInput } from "@/components/ui/DateInput";
import { Button } from "@/components/ui/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { SettingsCard } from "./SettingsCard";
import { SettingsSection } from "./SettingsSection";
import { SettingsField } from "./SettingsField";

export function ProfileTab() {
  const { user, updateProfile } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const strategyCurrent = useSelector(
    (state: RootState) => state.strategies.current,
  );

  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [gender, setGender] = useState(user?.gender || "not_specified");
  const [phone, setPhone] = useState(user?.phone || "");
  const [dob, setDob] = useState(user?.dob || "");
  const [monthStartDate, setMonthStartDate] = useState(
    user?.monthStartDate || 1,
  );
  const [needsTarget, setNeedsTarget] = useState(
    strategyCurrent?.protocol?.needs || user?.budgetTargets?.needs || 50,
  );
  const [savingsTarget, setSavingsTarget] = useState(
    strategyCurrent?.protocol?.savings || user?.budgetTargets?.savings || 20,
  );
  const [wantsTarget, setWantsTarget] = useState(
    strategyCurrent?.protocol?.wants || user?.budgetTargets?.wants || 30,
  );
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    dispatch(fetchStrategy());
  }, [dispatch]);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || "");
      setEmail(user.email || "");
      setGender(user.gender || "not_specified");
      setPhone(user.phone || "");
      setDob(user.dob || "");
      setMonthStartDate(user.monthStartDate || 1);
    }
  }, [user]);

  useEffect(() => {
    const effectiveProtocol = strategyCurrent?.protocol || user?.budgetTargets;
    if (effectiveProtocol) {
      setNeedsTarget(effectiveProtocol.needs ?? 50);
      setSavingsTarget(effectiveProtocol.savings ?? 20);
      setWantsTarget(effectiveProtocol.wants ?? 30);
    }
  }, [strategyCurrent?.protocol, user?.budgetTargets]);

  const isAdmin = user?.role === "admin";

  const handleUpdateProfile = async () => {
    if (!user) return;
    if (!isAdmin) {
      const total = needsTarget + savingsTarget + wantsTarget;
      if (total !== 100) {
        toast.error("Needs, savings and wants must add up to 100%");
        return;
      }
    }
    setIsUpdating(true);
    try {
      const budgetTargets = {
        needs: needsTarget,
        savings: savingsTarget,
        wants: wantsTarget,
      };

      // 1. Sync User Profile
      await updateProfile({
        displayName,
        email,
        gender,
        phone,
        dob,
        monthStartDate,
        ...(!isAdmin ? { budgetTargets } : {}),
      });

      // 2. Sync Strategy Protocol cloud data simultaneously (only for non-admin)
      if (!isAdmin) {
        await dispatch(
          saveStrategy({
            protocol: budgetTargets,
          }),
        );
      }

      toast.success("Profile saved");
    } catch (err) {
      console.error("Failed to update profile:", err);
      toast.error("Could not save. Please try again.");
    } finally {
      setIsUpdating(false);
    }
  };

  const currentProtocol = strategyCurrent?.protocol || user?.budgetTargets;

  const hasChanges =
    displayName !== (user?.displayName || "") ||
    email !== (user?.email || "") ||
    gender !== (user?.gender || "not_specified") ||
    phone !== (user?.phone || "") ||
    dob !== (user?.dob || "") ||
    monthStartDate !== (user?.monthStartDate || 1) ||
    needsTarget !== (currentProtocol?.needs ?? 50) ||
    savingsTarget !== (currentProtocol?.savings ?? 20) ||
    wantsTarget !== (currentProtocol?.wants ?? 30);

  const totalAllocated = needsTarget + savingsTarget + wantsTarget;

  return (
    <SettingsCard
      icon={User}
      title="Your profile"
      subtitle="Name, contact details and budget targets"
      footer={
        <Button
          onClick={handleUpdateProfile}
          disabled={isUpdating || !hasChanges}
          className="w-full sm:w-auto px-8 h-10 rounded-xl font-bold shadow-lg shadow-primary/20 text-xs disabled:opacity-50 disabled:shadow-none"
        >
          {isUpdating ? "Saving..." : "Save changes"}
        </Button>
      }
    >
      {/* 6-Field Responsive Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SettingsField label="Full name">
          <Input
            placeholder="Your full name"
            value={displayName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setDisplayName(e.target.value)
            }
          />
        </SettingsField>

        <SettingsField label="Email address">
          <Input
            placeholder="Email address"
            value={email}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setEmail(e.target.value)
            }
          />
        </SettingsField>

        <SettingsField label="Mobile number">
          <Input
            placeholder="Mobile number"
            value={phone}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setPhone(e.target.value)
            }
          />
        </SettingsField>

        <SettingsField label="Gender">
          <Select value={gender} onValueChange={(val) => setGender(val)}>
            <SelectTrigger className="h-11">
              <SelectValue placeholder="Select gender" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="other">Other</SelectItem>
              <SelectItem value="not_specified">Prefer not to say</SelectItem>
            </SelectContent>
          </Select>
        </SettingsField>

        <SettingsField label="Date of birth">
          <DateInput
            value={dob}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setDob(e.target.value)
            }
            className="pl-10 sm:pl-10 pr-3 sm:pr-4"
          />
        </SettingsField>

        <SettingsField label="Month starts on day (1 to 28)">
          <div className="relative group">
            <Input
              type="number"
              name="monthStartDate"
              inputMode="numeric"
              pattern="[0-9]*"
              min="1"
              max="28"
              value={monthStartDate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const val = parseInt(e.target.value);
                if (isNaN(val)) setMonthStartDate(1);
                else setMonthStartDate(Math.max(1, Math.min(28, val)));
              }}
              className="pl-10 sm:pl-10 pr-3"
            />
            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
          </div>
        </SettingsField>
      </div>

      {/* Financial Adherence Rules Section - User Only */}
      {!isAdmin && (
        <SettingsSection
          title="Budget targets"
          description="Share of income for each part"
          rightElement={
            <div className="flex items-center gap-3 bg-slate-50 dark:bg-white/5 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/10">
              <div className="text-xs font-semibold text-slate-400">Total</div>
              <div
                className={`text-sm font-bold ${
                  totalAllocated === 100 ? "text-emerald-500" : "text-rose-500"
                }`}
              >
                {totalAllocated}%
              </div>
            </div>
          }
        >
          {/* Multi-Segment Progress Bar (Needs, Savings, Wants) */}
          <div className="h-2.5 w-full bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden flex gap-0.5 p-0.5">
            <motion.div
              animate={{ width: `${needsTarget}%` }}
              className="h-full rounded-sm transition-all duration-300"
              style={{ backgroundColor: PLAN_COLORS.needs.color }}
              title={`Needs: ${needsTarget}%`}
            />
            <motion.div
              animate={{ width: `${savingsTarget}%` }}
              className="h-full rounded-sm transition-all duration-300"
              style={{ backgroundColor: PLAN_COLORS.savings.color }}
              title={`Savings: ${savingsTarget}%`}
            />
            <motion.div
              animate={{ width: `${wantsTarget}%` }}
              className="h-full rounded-sm transition-all duration-300"
              style={{ backgroundColor: PLAN_COLORS.wants.color }}
              title={`Wants: ${wantsTarget}%`}
            />
          </div>

          {/* 3 Metric Allocations Ordered: Needs -> Savings -> Wants */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              {
                label: "Needs",
                val: needsTarget,
                set: setNeedsTarget,
                color: PLAN_COLORS.needs.color,
              },
              {
                label: "Savings",
                val: savingsTarget,
                set: setSavingsTarget,
                color: PLAN_COLORS.savings.color,
              },
              {
                label: "Wants",
                val: wantsTarget,
                set: setWantsTarget,
                color: PLAN_COLORS.wants.color,
              },
            ].map((field) => (
              <div
                key={field.label}
                className={`p-2.5 sm:p-3.5 rounded-xl border border-slate-200/70 bg-slate-50 dark:border-white/10 dark:bg-white/5 space-y-2`}
              >
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                    <span
                      aria-hidden
                      className="size-2 rounded-full"
                      style={{ backgroundColor: field.color }}
                    />
                    {field.label}
                  </label>
                </div>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={field.val}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    field.set(parseInt(e.target.value) || 0)
                  }
                />
              </div>
            ))}
          </div>
        </SettingsSection>
      )}
    </SettingsCard>
  );
}
