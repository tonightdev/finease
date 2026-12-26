"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/store";
import { closeModal } from "@/store/slices/uiSlice";
import { createAccount } from "@/store/slices/accountsSlice";
import { addGoalAction } from "@/store/slices/goalsSlice";
import { createExpiryAction } from "@/store/slices/expiriesSlice";

import { useAuth } from "@/components/auth/AuthProvider";
import { AccountType } from "@repo/types";
import { loadPart } from "@/lib/lazy";

// These forms are loaded when first opened, which keeps the first load small.
const AddAccountModal = dynamic(
  () =>
    loadPart(() => import("@/components/accounts/AddAccountModal")).then(
      (m) => m.AddAccountModal,
    ),
  { ssr: false },
);
const EditGoalModal = dynamic(
  () =>
    loadPart(() => import("@/components/goals/EditGoalModal")).then(
      (m) => m.EditGoalModal,
    ),
  { ssr: false },
);
const AddExpiryModal = dynamic(
  () =>
    loadPart(() => import("@/components/expiries/AddExpiryModal")).then(
      (m) => m.AddExpiryModal,
    ),
  { ssr: false },
);
const WealthPulseModal = dynamic(
  () =>
    loadPart(() => import("@/components/dashboard/WealthPulseModal")).then(
      (m) => m.WealthPulseModal,
    ),
  { ssr: false },
);
const RecapModal = dynamic(
  () =>
    loadPart(() => import("@/components/dashboard/RecapModal")).then(
      (m) => m.RecapModal,
    ),
  { ssr: false },
);
const YearReviewModal = dynamic(
  () =>
    loadPart(() => import("@/components/dashboard/YearReviewModal")).then(
      (m) => m.YearReviewModal,
    ),
  { ssr: false },
);
const QuickShortcutsModal = dynamic(
  () =>
    loadPart(() => import("@/components/modals/QuickShortcutsModal")).then(
      (m) => m.QuickShortcutsModal,
    ),
  { ssr: false },
);

/** Stays true after the first opening, so closing can still animate. */
function useOpenedOnce(isOpen: boolean) {
  const [opened, setOpened] = useState(isOpen);
  if (isOpen && !opened) setOpened(true);
  return opened;
}

export function GlobalModals() {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const modals = useSelector((state: RootState) => state.ui.modals);
  const selection = useSelector((state: RootState) => state.ui.selection);

  const showAccount = useOpenedOnce(modals.isAccountModalOpen);
  const showGoal = useOpenedOnce(modals.isGoalModalOpen);
  const showExpiry = useOpenedOnce(modals.isExpiryModalOpen);
  const showPulse = useOpenedOnce(modals.isWealthPulseOpen);
  const showRecap = useOpenedOnce(modals.isRecapOpen);
  const showYear = useOpenedOnce(modals.isYearReviewOpen);
  const showShortcuts = useOpenedOnce(modals.isQuickShortcutsOpen);

  if (!user) return null;

  return (
    <>
      {/* Global Add Account Modal */}
      {showAccount && (
        <AddAccountModal
          isOpen={modals.isAccountModalOpen}
          onClose={() => dispatch(closeModal("isAccountModalOpen"))}
          onSave={async (data) => {
            await dispatch(
              createAccount({
                name: data.name,
                type: data.type as AccountType,
                assetType: "",
                balance: parseFloat(data.balance) || 0,
                minimumBalance: parseFloat(data.minimumBalance || "0") || 0,
                maxLimit: parseFloat(data.maxLimit || "0") || 0,
                currency: "INR",
                excludeFromAnalytics: data.excludeFromAnalytics,
              }),
            ).unwrap();
          }}
        />
      )}

      {/* Global Goal Modal */}
      {showGoal && (
        <EditGoalModal
          isOpen={modals.isGoalModalOpen}
          onClose={() => dispatch(closeModal("isGoalModalOpen"))}
          editingGoal={selection.selectedGoal}
          onSave={async (id, data) => {
            if (id) {
              // update logic handled by slice usually, but we keep it here for parity
            } else {
              await dispatch(
                addGoalAction({
                  userId: user.uid,
                  ...data,
                  currentAmount: 0,
                  startDate: new Date().toISOString(),
                  category: "General",
                }),
              ).unwrap();
            }
          }}
        />
      )}

      {/* Global Expiry Modal */}
      {showExpiry && (
        <AddExpiryModal
          isOpen={modals.isExpiryModalOpen}
          onClose={() => dispatch(closeModal("isExpiryModalOpen"))}
          onSave={async (data) => {
            await dispatch(createExpiryAction(data)).unwrap();
          }}
          expiry={selection.selectedExpiry}
        />
      )}

      {/* Monthly update and recap */}
      {showPulse && <WealthPulseModal />}
      {showRecap && <RecapModal />}
      {showYear && <YearReviewModal />}

      {/* Global Quick Shortcuts Modal */}
      {showShortcuts && <QuickShortcutsModal />}
    </>
  );
}
