"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { formatDate } from "@/lib/utils";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/NativeSelect";
import {
  Database,
  Users as UsersIcon,
  Search,
  Loader2,
  AlertTriangle,
  UserPlus,
  RefreshCw,
  ShieldCheck,
  UserCog,
  ShieldHalf,
  Trash2,
  Mail,
  Zap,
  CheckCircle2,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/components/auth/AuthProvider";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { motion, AnimatePresence } from "framer-motion";

interface User {
  id: string;
  email: string;
  displayName: string;
  role: string;
  photoURL?: string;
  lastActiveAt?: string;
}

interface DeletedItem {
  id: string;
  collection: string;
  deletedAt: string;
  description?: string;
  name?: string;
  amount?: number;
  [key: string]: string | number | boolean | null | undefined | object;
}

export default function AdminPurgePage() {
  const {
    user: currentUser,
    accounts: localAccounts,
    switchAccount,
    authorizeSubNode,
  } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [deletedItems, setDeletedItems] = useState<DeletedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [purgingId, setPurgingId] = useState<string | null>(null);
  const [authorizingId, setAuthorizingId] = useState<string | null>(null);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    item: DeletedItem | null;
  }>({
    isOpen: false,
    item: null,
  });

  const fetchUsers = useCallback(async () => {
    try {
      const res = await api.get<User[]>("/admin/users");
      setUsers(res.data);
    } catch {
      toast.error("Could not load the users");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDeletedItems = useCallback(async (uid: string) => {
    if (!uid) {
      setDeletedItems([]);
      return;
    }
    setItemsLoading(true);
    try {
      const res = await api.get<DeletedItem[]>(
        `/admin/users/${uid}/deleted-items`,
      );
      setDeletedItems(res.data);
    } catch {
      toast.error("Could not load the deleted items");
    } finally {
      setItemsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
      fetchUsers();
    }
  }, [currentUser, fetchUsers]);

  useEffect(() => {
    if (selectedUserId) {
      fetchDeletedItems(selectedUserId);
    }
  }, [selectedUserId, fetchDeletedItems]);

  const handlePurge = useCallback(async () => {
    if (!confirmModal.item) return;

    const { id, collection } = confirmModal.item;
    setPurgingId(id);
    try {
      await api.delete(`/admin/purge/${collection}/${id}`);
      setDeletedItems((prev) => prev.filter((item) => item.id !== id));
      toast.success("Deleted for good");
    } catch {
      toast.error("Could not delete it");
    } finally {
      setPurgingId(null);
      setConfirmModal({ isOpen: false, item: null });
    }
  }, [confirmModal.item]);

  const handleAuthorizeNode = async (uid: string) => {
    setAuthorizingId(uid);
    try {
      await authorizeSubNode(uid);
      toast.success("Account added to this device");
    } catch {
      toast.error("Could not add the account");
    } finally {
      setAuthorizingId(null);
    }
  };

  const handleNuclearPurge = async (uid?: string) => {
    const targetId = uid || selectedUserId;
    if (!targetId) return;

    const confirmed = window.confirm(
      "Delete all data of this user for good? The user stays and can start again.",
    );
    if (!confirmed) return;

    setItemsLoading(true);
    try {
      await api.post(`/admin/users/${targetId}/nuclear-purge`);
      if (targetId === selectedUserId) {
        setDeletedItems([]);
      }
      toast.success("Data deleted");
    } catch {
      toast.error("Could not delete the data");
    } finally {
      setItemsLoading(false);
    }
  };

  const handleHardDelete = async (uid?: string) => {
    const targetId = uid || selectedUserId;
    if (!targetId) return;

    const confirmed = window.confirm(
      "Delete this user and all their data for good? This cannot be undone.",
    );
    if (!confirmed) return;

    setItemsLoading(true);
    try {
      await api.delete(`/admin/users/${targetId}`);
      setUsers((prev) => prev.filter((u) => u.id !== targetId));
      if (targetId === selectedUserId) {
        setSelectedUserId("");
        setDeletedItems([]);
      }
      toast.success("User deleted");
    } catch {
      toast.error("Could not delete the user");
    } finally {
      setItemsLoading(false);
    }
  };

  const filteredItems = deletedItems.filter((item) => {
    const searchStr = (
      item.description ||
      item.name ||
      item.id ||
      ""
    ).toLowerCase();
    return searchStr.includes(searchTerm.toLowerCase());
  });

  const filteredUsers = users
    .filter((u) => {
      const isCurrentUser = u.id === currentUser?.uid;
      const searchStr = (u.displayName || u.email || "").toLowerCase();
      return searchStr.includes(searchTerm.toLowerCase()) && !isCurrentUser;
    })
    .sort((a, b) =>
      (a.displayName || a.email || "").localeCompare(
        b.displayName || b.email || "",
        undefined,
        { sensitivity: "base" },
      ),
    );

  if (loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-white/50 dark:bg-slate-950/50 backdrop-blur-sm z-50">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Deleted items"
        subtitle="Erase what users have deleted, for good"
        backHref="/admin/dashboard"
      />

      <div className="flex flex-wrap gap-6 lg:items-start relative z-10">
        {/* User Dropdown / Listing Sidebar */}
        <div className="flex-1 lg:flex-[4] min-w-[300px]">
          {/* Mobile Dropdown Selector */}
          <div className="lg:hidden">
            <NativeSelect
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
            >
              <option value="">Choose a user</option>
              {filteredUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/5 overflow-hidden shadow-sm shadow-slate-200/50 dark:shadow-none flex flex-col lg:h-[calc(100dvh-12rem)] hidden lg:flex">
            <div className="p-6 border-b border-slate-100 dark:border-white/5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                    <UsersIcon className="size-4" />
                  </div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Users
                  </h3>
                </div>
                <button
                  onClick={fetchUsers}
                  className="text-slate-500 dark:text-slate-400 hover:text-primary transition-colors"
                >
                  <RefreshCw className="size-3.5" />
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-500 dark:text-slate-400 z-10 pointer-events-none" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-11"
                  placeholder="Search users"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-2">
              {filteredUsers.map((u) => {
                const isActive = selectedUserId === u.id;
                const isLocal = localAccounts.some((la) => la.uid === u.id);

                return (
                  <button
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    className={`w-full group rounded-2xl p-3 flex items-center gap-4 transition-all relative overflow-hidden ${isActive ? "bg-primary text-white shadow-lg shadow-primary/20" : "hover:bg-slate-50 dark:hover:bg-white/5 text-slate-600 dark:text-slate-400"}`}
                  >
                    <div
                      className={`size-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${isActive ? "bg-white/20" : "bg-slate-100 dark:bg-white/5"}`}
                    >
                      {u.photoURL ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={u.photoURL}
                          alt=""
                          className="size-full rounded-xl object-cover"
                          loading="lazy"
                        />
                      ) : (
                        u.displayName.charAt(0)
                      )}
                    </div>
                    <div className="flex flex-col items-start min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 w-full">
                        <span
                          className={`text-xs font-bold truncate ${isActive ? "text-white" : "text-slate-900 dark:text-white"}`}
                        >
                          {u.displayName}
                        </span>
                        {u.role === "admin" && (
                          <ShieldCheck
                            className={`size-3 shrink-0 ${isActive ? "text-white/70" : "text-primary/50"}`}
                          />
                        )}
                        {isLocal && (
                          <div
                            className={`size-1.5 rounded-full shrink-0 ${isActive ? "bg-white" : "bg-primary"}`}
                            title="Signed in on this device"
                          />
                        )}
                      </div>
                      <span
                        className={`text-xs font-bold truncate opacity-70 ${isActive ? "text-white" : "text-slate-500 dark:text-slate-400"}`}
                      >
                        {u.email}
                      </span>
                    </div>

                    {u.id === currentUser?.uid && (
                      <div
                        className={`text-xs font-bold tracking-tighter px-1.5 py-0.5 rounded ${isActive ? "bg-white/20 text-white" : "bg-primary/10 text-primary"}`}
                      >
                        You
                      </div>
                    )}

                    {isActive && (
                      <motion.div
                        layoutId="active-indicator"
                        className="absolute left-0 top-0 bottom-0 w-1 bg-white"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-white/5 mt-auto">
              <button
                onClick={() => router.push("/login?mode=add")}
                className="w-full h-11 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-white/5 hover:border-primary/50 hover:text-primary transition-all font-sans"
              >
                <UserPlus className="size-4" />
                Add account to this device
              </button>
            </div>
          </div>
        </div>

        {/* Data Fragments Panel */}
        <div className="flex-1 lg:flex-[8] min-w-[300px] space-y-6">
          <AnimatePresence mode="wait">
            {!selectedUserId ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
              >
                <div className="lg:h-[calc(100dvh-12rem)] bg-slate-50/50 dark:bg-slate-900/20 border-2 border-dashed border-slate-200 dark:border-white/5 rounded-[3rem] flex flex-col items-center justify-center p-8 lg:p-12 text-center min-h-[400px]">
                  <div className="size-24 rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center text-slate-300 dark:text-slate-700 mb-8 border border-white/10 shadow-sm">
                    <Zap className="size-12 fill-current" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                    Choose a user
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-bold max-w-[280px] leading-relaxed">
                    Their deleted items are shown here.
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={selectedUserId}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Active Selection Hero */}
                <div className="relative p-3 sm:p-8 rounded-2xl  bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/5 overflow-hidden shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-4 sm:gap-6">
                      <div className="size-16 sm:size-20 rounded-2xl  bg-primary/10 flex items-center justify-center text-primary text-xl sm:text-2xl font-bold border-2 border-primary/20 shadow-xl shadow-primary/20 shrink-0">
                        {users
                          .find((u) => u.id === selectedUserId)
                          ?.displayName.charAt(0)}
                      </div>
                      <div className="space-y-0.5 sm:space-y-1 min-w-0">
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                          {
                            users.find((u) => u.id === selectedUserId)
                              ?.displayName
                          }
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1 text-primary">
                            <UserCog className="size-3" />
                            <span className="capitalize">
                              {users.find((u) => u.id === selectedUserId)?.role}
                            </span>
                          </span>
                          <span className="flex items-center gap-1">
                            <Mail className="size-3" />
                            {users.find((u) => u.id === selectedUserId)?.email}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {localAccounts.some((a) => a.uid === selectedUserId) ? (
                        <button
                          onClick={() => switchAccount(selectedUserId)}
                          className="flex-1 sm:flex-initial px-4 h-9 bg-primary/10 text-primary rounded-xl text-xs font-bold flex items-center justify-center gap-2 hover:bg-primary hover:text-white transition-all border border-primary/20"
                        >
                          <Zap className="size-3" />
                          Switch
                        </button>
                      ) : (
                        <button
                          onClick={() => handleAuthorizeNode(selectedUserId)}
                          disabled={authorizingId === selectedUserId}
                          className="flex-1 sm:flex-initial px-4 h-9 bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border border-slate-100 dark:border-white/10 hover:border-primary/50 hover:text-primary transition-all disabled:opacity-50"
                        >
                          {authorizingId === selectedUserId ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <ShieldHalf className="size-3" />
                          )}
                          Add to device
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 mt-6 w-full">
                    <StatItem
                      label="Deleted items"
                      value={deletedItems.length}
                      color="text-rose-600 dark:text-rose-400"
                    />
                    <StatItem
                      label="On this device"
                      value={
                        localAccounts.some((a) => a.uid === selectedUserId)
                          ? "Yes"
                          : "No"
                      }
                      color={
                        localAccounts.some((a) => a.uid === selectedUserId)
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-amber-700 dark:text-amber-400"
                      }
                    />
                  </div>
                </div>

                {/* Listing of fragments */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-2">
                    <div className="flex items-center gap-2">
                      <Database className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-none">
                        Deleted items
                        <span className="ml-1 sm:ml-2 text-slate-500 dark:text-slate-400">
                          ({filteredItems.length})
                        </span>
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto">
                      <button
                        onClick={() => handleNuclearPurge()}
                        disabled={itemsLoading}
                        className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:text-amber-600 disabled:opacity-30 flex items-center gap-1 whitespace-nowrap"
                        title="Delete all data, keep the user"
                      >
                        <Zap className="size-3 fill-current shrink-0" />
                        Delete all data
                      </button>
                      <button
                        onClick={() => handleHardDelete()}
                        disabled={itemsLoading}
                        className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-600 disabled:opacity-30 flex items-center gap-1 whitespace-nowrap"
                        title="Delete the user and all data"
                      >
                        <AlertTriangle className="size-3 fill-current shrink-0" />
                        Delete user
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 relative">
                    {itemsLoading ? (
                      <div className="flex items-center justify-center p-20">
                        <Loader2 className="size-8 text-primary animate-spin" />
                      </div>
                    ) : filteredItems.length === 0 ? (
                      <div className="flex flex-col items-center justify-center p-20 text-center space-y-4 bg-emerald-500/[0.02] border-2 border-dashed border-emerald-500/10 rounded-[3rem]">
                        <div className="size-16 rounded-3xl bg-emerald-500/10 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="size-8" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            Nothing to erase
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold">
                            This user has no deleted items.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <ListGrid>
                        {filteredItems.map((item) => (
                          <ListCard
                            key={item.id}
                            letter={item.collection.charAt(0)}
                            tone="slate"
                            title={item.description || item.name || "No name"}
                            subtitle={
                              <span className="capitalize">
                                {item.collection}
                              </span>
                            }
                            value={
                              item.amount === undefined
                                ? undefined
                                : `₹${item.amount.toLocaleString("en-IN")}`
                            }
                            note={`Deleted ${formatDate(item.deletedAt)}`}
                            actions={[
                              {
                                label: "Erase",
                                icon: Trash2,
                                danger: true,
                                quick: true,
                                busy: purgingId === item.id,
                                onClick: () =>
                                  setConfirmModal({ isOpen: true, item }),
                              },
                            ]}
                          />
                        ))}
                      </ListGrid>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title="Erase for good?"
        message={
          <div className="space-y-4">
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex gap-3">
              <AlertTriangle className="size-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <p className="text-xs font-bold text-rose-500/80 leading-relaxed ">
                This cannot be undone.
              </p>
            </div>
            {confirmModal.item && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 text-xs space-y-2">
                <div className="flex justify-between items-center px-1">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold">
                    Type
                  </span>
                  <span className="text-primary font-bold bg-primary/10 px-2 py-1 rounded-lg">
                    {confirmModal.item.collection}
                  </span>
                </div>
                <div className="flex justify-between items-center px-1">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold">
                    ID
                  </span>
                  <span className="dark:text-white font-bold bg-slate-200 dark:bg-white/10 px-2 py-1 rounded-lg truncate max-w-[150px]">
                    {confirmModal.item.id}
                  </span>
                </div>
              </div>
            )}
          </div>
        }
        onConfirm={handlePurge}
        onCancel={() => setConfirmModal({ isOpen: false, item: null })}
      />
    </PageContainer>
  );
}

function StatItem({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="flex-1 p-2.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 flex flex-col gap-1 items-center justify-center text-center">
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 leading-tight">
        {label}
      </span>
      <span className={`text-xs font-bold truncate w-full ${color}`}>
        {value}
      </span>
    </div>
  );
}
