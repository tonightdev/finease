import React, { useState } from "react";
import { ArrowLeftRight, Plus } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export function IdentitiesTab() {
  const {
    user,
    accounts: authAccounts,
    switchAccount,
    removeAccount,
  } = useAuth();

  const [identityToRemove, setIdentityToRemove] = useState<{
    uid: string;
    label: string;
  } | null>(null);

  const handleAddIdentity = () => {
    window.location.href = "/login?mode=add";
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      <div className="flex items-center justify-between px-1">
        <h4 className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          Accounts on this device
        </h4>
        <Button
          onClick={handleAddIdentity}
          variant="outline"
          size="sm"
          className="h-9 px-4 rounded-xl border-dashed border-primary/40 text-primary hover:bg-primary/5 font-semibold text-sm gap-2 shadow-none"
        >
          <Plus size={14} /> Add account
        </Button>
      </div>

      <ListGrid>
        {authAccounts.map((acc) => {
          const inUse = acc.uid === user?.uid;
          const name = acc.displayName || "No name";
          return (
            <ListCard
              key={acc.uid}
              letter={(acc.displayName || acc.email || "?").charAt(0)}
              title={name}
              subtitle={acc.email}
              highlight={inUse ? "blue" : undefined}
              badge={inUse ? <Badge tone="green">In use now</Badge> : undefined}
              actions={
                inUse
                  ? []
                  : [
                      {
                        label: "Switch",
                        icon: ArrowLeftRight,
                        quick: true,
                        onClick: () => switchAccount(acc.uid),
                      },
                    ]
              }
              onDelete={
                authAccounts.length > 1 && !inUse
                  ? () =>
                      setIdentityToRemove({
                        uid: acc.uid,
                        label: acc.email || acc.displayName || "this account",
                      })
                  : undefined
              }
              deleteLabel="Remove"
            />
          );
        })}
      </ListGrid>

      <ConfirmModal
        isOpen={Boolean(identityToRemove)}
        onCancel={() => setIdentityToRemove(null)}
        onConfirm={() => {
          if (identityToRemove) {
            removeAccount(identityToRemove.uid);
            setIdentityToRemove(null);
          }
        }}
        title="Remove account"
        message={`Remove ${identityToRemove?.label} from this device? You can sign in again any time.`}
        confirmText="Remove"
        isDestructive
      />
    </div>
  );
}
