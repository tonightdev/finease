"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import api from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { Badge } from "@/components/ui/Badge";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  User as UserIcon,
  Eraser,
  RotateCcw,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Loader2,
  Search,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/components/auth/AuthProvider";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

interface User {
  id: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
  status?: "active" | "inactive";
  createdAt: string;
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: async () => {},
  });

  const fetchUsers = useCallback(async () => {
    try {
      const res = await api.get<User[]>("/admin/users");
      // Filter out current user from the list
      const filtered = res.data.filter((u: User) => u.id !== currentUser?.uid);
      setUsers(filtered);
    } catch {
      toast.error("Could not load the users");
    } finally {
      setLoading(false);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    if (currentUser) {
      fetchUsers();
    }
  }, [currentUser, fetchUsers]);

  const toggleUserStatus = (uid: string, currentStatus: string) => {
    const newStatus = currentStatus === "inactive" ? "active" : "inactive";
    setConfirmModal({
      isOpen: true,
      title: newStatus === "active" ? "Activate user?" : "Deactivate user?",
      message:
        newStatus === "active"
          ? "They can sign in again."
          : "They cannot sign in until you activate them again. Their data is kept.",
      onConfirm: async () => {
        try {
          await api.put(`/admin/users/${uid}`, { status: newStatus });
          setUsers((prev) =>
            prev.map((u) =>
              u.id === uid ? { ...u, status: newStatus as User["status"] } : u,
            ),
          );
          toast.success(
            newStatus === "active" ? "User activated" : "User deactivated",
          );
        } catch {
          toast.error("Could not update the user");
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const changeUserRole = (uid: string, currentRole: string) => {
    const newRole = currentRole === "admin" ? "user" : "admin";
    setConfirmModal({
      isOpen: true,
      title: "Change role?",
      message:
        newRole === "admin"
          ? "They can see and manage every user."
          : "They lose access to the admin pages.",
      onConfirm: async () => {
        try {
          await api.put(`/admin/users/${uid}`, { role: newRole });
          setUsers((prev) =>
            prev.map((u) =>
              u.id === uid ? { ...u, role: newRole as User["role"] } : u,
            ),
          );
          toast.success("Role changed");
        } catch {
          toast.error("Could not change the role");
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };
  const resetUserTour = (uid: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Show the tour again?",
      message:
        "This user sees the welcome tour the next time they open the app.",
      onConfirm: async () => {
        try {
          await api.put(`/admin/users/${uid}/reset-onboarding`);
          toast.success("The tour is shown again");
        } catch {
          toast.error("Could not reset the tour");
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const nuclearPurgeUserData = (uid: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Delete all data of this user?",
      message:
        "All their accounts, goals, expiries and other records are deleted for good. The user stays and can start again.",
      onConfirm: async () => {
        try {
          await api.post(`/admin/users/${uid}/nuclear-purge`);
          toast.success("Data deleted");
        } catch {
          toast.error("Could not delete the data");
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const hardDeleteUser = (uid: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Delete this user?",
      message:
        "The user and all their data are deleted for good. This cannot be undone.",
      onConfirm: async () => {
        try {
          await api.delete(`/admin/users/${uid}`);
          setUsers((prev) => prev.filter((u) => u.id !== uid));
          toast.success("User deleted");
        } catch {
          toast.error("Could not delete the user");
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const enableGlobalTour = () => {
    setConfirmModal({
      isOpen: true,
      title: "Show the tour to everyone?",
      message:
        "Every user sees the welcome tour the next time they open the app.",
      onConfirm: async () => {
        try {
          await api.post("/admin/users/enable-tour");
          toast.success("Everyone sees the tour again");
        } catch {
          toast.error("Could not reset the tour");
        }
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const filteredUsers = useMemo(() => {
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase()),
    );
  }, [users, searchTerm]);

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
        title="Users"
        subtitle={`${users.length} ${users.length === 1 ? "person" : "people"} besides you`}
        actions={
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <Button
              size="sm"
              onClick={enableGlobalTour}
              className="w-full sm:w-auto"
              leftIcon={<Zap className="size-3.5 fill-current" />}
            >
              Show tour to all
            </Button>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-500 dark:text-slate-400 z-10 pointer-events-none" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
                placeholder="Search users"
              />
            </div>
          </div>
        }
      />

      <ListGrid>
        {filteredUsers.map((u) => {
          const inactive = u.status === "inactive";
          return (
            <ListCard
              key={u.id}
              icon={u.role === "admin" ? ShieldAlert : UserIcon}
              tone={u.role === "admin" ? "violet" : "blue"}
              title={u.displayName}
              subtitle={u.email}
              note={
                <Badge
                  tone={inactive ? "rose" : "green"}
                  icon={inactive ? XCircle : CheckCircle2}
                >
                  {inactive ? "Inactive" : "Active"}
                </Badge>
              }
              actions={[
                {
                  label: u.role === "admin" ? "Make user" : "Make admin",
                  icon: ShieldAlert,
                  onClick: () => changeUserRole(u.id, u.role),
                },
                {
                  label: inactive ? "Activate" : "Deactivate",
                  icon: inactive ? CheckCircle2 : XCircle,
                  onClick: () => toggleUserStatus(u.id, u.status || "active"),
                },
                {
                  label: "Show tour again",
                  icon: RotateCcw,
                  onClick: () => resetUserTour(u.id),
                },
                {
                  label: "Delete data, keep user",
                  icon: Eraser,
                  danger: true,
                  onClick: () => nuclearPurgeUserData(u.id),
                },
              ]}
              onDelete={() => hardDeleteUser(u.id)}
              deleteLabel="Delete user and data"
            />
          );
        })}
      </ListGrid>

      {filteredUsers.length === 0 && (
        <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
          No users found
        </div>
      )}

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </PageContainer>
  );
}
