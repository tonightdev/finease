"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, User } from "lucide-react";
import api from "@/lib/api";
import { ActivityLog } from "@repo/types";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { formatDate } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Badge, type Tone } from "@/components/ui/Badge";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { EmptyNote } from "@/components/wealth/Panel";

const ACTION_TONES: Record<string, Tone> = {
  create: "green",
  update: "amber",
  delete: "rose",
};

export default function ActivitiesPage() {
  const [activities, setActivities] = useState<
    (ActivityLog & { id: string })[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedActivity, setSelectedActivity] = useState<
    (ActivityLog & { id: string }) | null
  >(null);

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        const res =
          await api.get<(ActivityLog & { id: string })[]>("/admin/activities");
        setActivities(res.data);
      } catch (error) {
        console.error("Failed to fetch activities", error);
      } finally {
        setLoading(false);
      }
    };
    fetchActivities();
  }, []);

  const filteredActivities = activities.filter(
    (a) =>
      a.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.entityType.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const getActionColor = (action: string) => {
    switch (action) {
      case "create":
        return "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10";
      case "update":
        return "text-amber-700 dark:text-amber-400 bg-amber-500/10";
      case "delete":
        return "text-rose-600 dark:text-rose-400 bg-rose-500/10";
      default:
        return "text-primary bg-primary/10";
    }
  };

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
        title="Activity"
        subtitle="What users did, newest first"
        backHref="/admin/dashboard"
      />

      <div className="relative">
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none z-10">
          <Search className="h-4 w-4 text-slate-500 dark:text-slate-400" />
        </div>
        <Input
          type="text"
          placeholder="Search activity"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-11 pr-4"
        />
      </div>

      {filteredActivities.length === 0 ? (
        <EmptyNote>Nothing found.</EmptyNote>
      ) : (
        <ListGrid>
          {filteredActivities.map((activity) => (
            <ListCard
              key={activity.id}
              icon={User}
              tone={ACTION_TONES[activity.action] ?? "slate"}
              title={activity.userName}
              subtitle={activity.description}
              note={formatDate(activity.timestamp)}
              value={
                <Badge tone={ACTION_TONES[activity.action] ?? "slate"}>
                  <span className="capitalize">{activity.action}</span>
                </Badge>
              }
              onOpen={() => setSelectedActivity(activity)}
            />
          ))}
        </ListGrid>
      )}

      {/* Detail Modal */}
      <Modal
        isOpen={!!selectedActivity}
        onClose={() => setSelectedActivity(null)}
        title="Activity"
        maxWidth="max-w-2xl"
      >
        {selectedActivity && (
          <div className="space-y-6 py-2">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[200px] p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-white/5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                  When
                </span>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {formatDate(selectedActivity.timestamp)}
                </p>
                <p className="text-xs font-bold text-slate-500 mt-0.5">
                  {new Date(selectedActivity.timestamp).toLocaleTimeString()}
                </p>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-white/5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                  User
                </span>
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {selectedActivity.userName}
                </p>
                <p className="text-xs font-bold text-slate-500 mt-0.5 truncate">
                  {selectedActivity.userEmail}
                </p>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-2 px-1">
                Details
              </span>
              <div className="p-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/5 rounded-2xl shadow-inner">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
                  {selectedActivity.description}
                </p>
              </div>
            </div>

            {!!(
              selectedActivity.previousState || selectedActivity.newState
            ) && (
              <div className="space-y-4">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block px-1">
                  What changed
                </span>
                <div className="flex flex-col gap-4">
                  {!!selectedActivity.previousState && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-rose-600 dark:text-rose-400 px-1">
                        Before
                      </span>
                      <pre className="p-4 bg-slate-900 text-slate-300 rounded-2xl text-xs tabular-nums overflow-x-auto whitespace-pre-wrap">
                        {JSON.stringify(
                          selectedActivity.previousState,
                          null,
                          2,
                        )}
                      </pre>
                    </div>
                  )}
                  {!!selectedActivity.newState && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 px-1">
                        After
                      </span>
                      <pre className="p-4 bg-slate-900 text-slate-300 rounded-2xl text-xs tabular-nums overflow-x-auto whitespace-pre-wrap">
                        {JSON.stringify(selectedActivity.newState, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex gap-4">
              <div className="flex-1 p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-center">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                  Action
                </span>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded ${getActionColor(selectedActivity.action)}`}
                >
                  <span className="capitalize">{selectedActivity.action}</span>
                </span>
              </div>
              <div className="flex-1 p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl text-center">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                  Record
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  <span className="capitalize">
                    {selectedActivity.entityType}
                  </span>
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}
