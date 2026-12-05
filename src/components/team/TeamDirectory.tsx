"use client";

import { useEffect, useMemo, useState } from "react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { canManageWorkspace } from "@/lib/permissions";
import { isTaskOverdue } from "@/lib/date";
import { formatPhoneNumber } from "@/lib/utils";
import {
  DEPARTMENTS,
  MEMBER_ROLES,
  type Department,
  type MemberRole,
} from "@/lib/types";
import { DepartmentChip } from "@/components/ui/Badges";
import { CustomSelect } from "@/components/ui/Controls";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { Plus, X } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";

export function TeamDirectory() {
  const { data, members, tasks, searchQuery, addTeamMember, updateTeamMember } =
    useWorkspace();
  const currentMember = data.currentMember;
  const isLeader = canManageWorkspace(currentMember);
  const isOwner = currentMember?.role === "Owner";

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [department, setDepartment] = useState<Department>("Social Media");
  const [role, setRole] = useState<MemberRole>("Team Member");
  const [sendInvite, setSendInvite] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!addOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addOpen]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) =>
      `${m.name} ${m.email} ${m.department} ${m.role}`
        .toLowerCase()
        .includes(q)
    );
  }, [members, searchQuery]);

  const workloadByMember = useMemo(() => {
    const map = new Map<string, { open: number; overdue: number }>();
    for (const t of tasks) {
      if (!t.assigned_to || t.status === "Done") continue;
      const cur = map.get(t.assigned_to) ?? { open: 0, overdue: 0 };
      cur.open += 1;
      if (isTaskOverdue(t, data.todayIST)) cur.overdue += 1;
      map.set(t.assigned_to, cur);
    }
    return map;
  }, [data.todayIST, tasks]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await addTeamMember({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
      telegram_chat_id: telegramChatId.trim() || null,
      department,
      role,
      sendInvite,
    });
    setSubmitting(false);
    if (ok) {
      setName("");
      setEmail("");
      setPhone("");
      setTelegramChatId("");
      setAddOpen(false);
    }
  };

  const deptOptions = useMemo(
    () => DEPARTMENTS.map((d) => ({ value: d, label: d })),
    []
  );

  const roleOptions = useMemo(
    () =>
      MEMBER_ROLES.filter((r) => isOwner || r !== "Owner").map((r) => ({
        value: r,
        label: r,
      })),
    [isOwner]
  );

  if (!isLeader) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="type-page-title text-[var(--text-primary)]">
            Team directory
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-[65ch]">
            Everyone sees the shared schedule. Team members update their own
            tasks, while owners and managers assign work and adjust schedules.
          </p>
        </div>

        {isLeader && (
          <Button
            variant="primary"
            size="md"
            label="Add member"
            icon={<Icon icon={Plus} />}
            onClick={() => setAddOpen(true)}
            className="self-start sm:self-auto"
          />
        )}
      </div>

      <div className="atelier-panel rounded-[10px]">
        {/* Mobile Team List */}
        <div className="md:hidden divide-y divide-[var(--border-hairline)]">
          {filteredMembers.map((m) => {
            const load = workloadByMember.get(m.id) ?? {
              open: 0,
              overdue: 0,
            };
            const formattedPhone = formatPhoneNumber(m.phone);
            return (
              <div
                key={`mob-${m.id}`}
                className={`p-4 space-y-3 ${!m.active ? "opacity-60" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <MemberAvatar
                      name={m.name}
                      avatarUrl={m.avatar_url}
                      size="sm"
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                      <p className="type-task-title font-semibold truncate">{m.name}</p>
                      {!m.active && (
                        <span className="type-micro font-medium text-[var(--danger-text)]">
                          Inactive
                        </span>
                      )}
                      {m.has_push && (
                        <span className="type-micro text-[var(--status-ok)]">
                          Push on
                        </span>
                      )}
                    </div>
                    <p className="type-meta text-[var(--text-muted)] truncate">
                      {m.email}
                    </p>
                    {formattedPhone && (
                      <p className="type-meta tabular-nums text-[var(--text-secondary)] mt-0.5">
                        {formattedPhone}
                      </p>
                    )}
                    </div>
                  </div>
                  <div className="text-xs tabular-nums text-right shrink-0">
                    <span className="text-[var(--text-secondary)]">
                      {load.open} open
                    </span>
                    {load.overdue > 0 && (
                      <span className="block text-[var(--danger-text)]">
                        {load.overdue} overdue
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {isLeader ? (
                    <CustomSelect
                      aria-label={`Department for ${m.name}`}
                      value={m.department}
                      onChange={(val) =>
                        updateTeamMember(m.id, {
                          department: val as Department,
                        })
                      }
                      options={deptOptions}
                    />
                  ) : (
                    <DepartmentChip department={m.department} />
                  )}

                  {isLeader && (isOwner || m.role !== "Owner") ? (
                    <CustomSelect
                      aria-label={`Role for ${m.name}`}
                      value={m.role}
                      onChange={(val) =>
                        updateTeamMember(m.id, {
                          role: val as MemberRole,
                        })
                      }
                      options={roleOptions}
                      align="right"
                    />
                  ) : (
                    <span className="px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                      {m.role}
                    </span>
                  )}
                </div>

                {isLeader && m.id !== currentMember?.id && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => updateTeamMember(m.id, { active: !m.active })}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-4"
                    >
                      {m.active ? "Deactivate" : "Reactivate"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop Team Table */}
        <div className="hidden md:block">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                <th className="px-4 py-3 font-medium">Member</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Open tasks</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Exceptions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredMembers.map((m) => {
                const load = workloadByMember.get(m.id) ?? {
                  open: 0,
                  overdue: 0,
                };
                const formattedPhone = formatPhoneNumber(m.phone);
                return (
                  <tr
                    key={m.id}
                    className={`group hover:bg-[var(--bg-hover)]/40 transition-colors ${
                      !m.active ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <MemberAvatar
                          name={m.name}
                          avatarUrl={m.avatar_url}
                          size="sm"
                        />
                        <div>
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {m.name}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {m.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {isLeader ? (
                        <CustomSelect
                          aria-label={`Department for ${m.name}`}
                          value={m.department}
                          onChange={(val) =>
                            updateTeamMember(m.id, {
                              department: val as Department,
                            })
                          }
                          options={deptOptions}
                          className="w-36"
                        />
                      ) : (
                        <DepartmentChip department={m.department} />
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {isLeader && (isOwner || m.role !== "Owner") ? (
                        <CustomSelect
                          aria-label={`Role for ${m.name}`}
                          value={m.role}
                          onChange={(val) =>
                            updateTeamMember(m.id, {
                              role: val as MemberRole,
                            })
                          }
                          options={roleOptions}
                          className="w-36"
                        />
                      ) : (
                        <span className="text-[var(--text-secondary)]">
                          {m.role}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      <span className="text-[var(--text-primary)]">
                        {load.open} open
                      </span>
                      {load.overdue > 0 && (
                        <span className="ml-2 text-[var(--danger-text)] font-medium">
                          ({load.overdue} overdue)
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formattedPhone || m.telegram_chat_id || "—"}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        {!m.active && (
                          <span className="text-xs font-medium text-[var(--danger-text)]">
                            Inactive
                          </span>
                        )}
                        {m.has_push && (
                          <span className="text-xs text-[var(--status-ok)]">
                            Push enabled
                          </span>
                        )}
                        {m.active && !m.has_push && (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                        {isLeader && m.id !== currentMember?.id && (
                          <button
                            type="button"
                            onClick={() =>
                              updateTeamMember(m.id, { active: !m.active })
                            }
                            className={`text-xs transition-opacity ${
                              m.active
                                ? "opacity-0 group-hover:opacity-100 focus:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                : "text-[var(--accent)] hover:underline"
                            }`}
                          >
                            {m.active ? "Deactivate" : "Reactivate"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Member Modal */}
      {addOpen && (
        <div
          onClick={() => setAddOpen(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-[2px]"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add team member"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md atelier-glass rounded-t-[24px] sm:rounded-[16px] max-h-[90dvh] overflow-y-auto pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-0"
          >
            <div
              aria-hidden="true"
              className="sm:hidden w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mt-2.5"
            />
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
              <h2 className="font-display text-lg font-medium">
                Add team member
              </h2>
              <IconButton
                variant="ghost"
                size="sm"
                label="Close dialog"
                icon={<Icon icon={X} />}
                onClick={() => setAddOpen(false)}
              />
            </div>
            <form onSubmit={handleAdd} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-[6px] px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Work email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@luxepremium.in"
                  className="w-full rounded-[6px] px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Department
                  </label>
                  <CustomSelect
                    aria-label="Member department"
                    value={department}
                    onChange={(val) => setDepartment(val as Department)}
                    options={deptOptions}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Role
                  </label>
                  <CustomSelect
                    aria-label="Member role"
                    value={role}
                    onChange={(val) => setRole(val as MemberRole)}
                    options={roleOptions}
                    align="right"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    WhatsApp number
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                    className="w-full rounded-[6px] px-3 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Telegram ID (optional)
                  </label>
                  <input
                    type="text"
                    value={telegramChatId}
                    onChange={(e) => setTelegramChatId(e.target.value)}
                    placeholder="123456789"
                    className="w-full rounded-[6px] px-3 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendInvite}
                  onChange={(e) => setSendInvite(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>Send email invitation immediately</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  size="md"
                  label="Cancel"
                  onClick={() => setAddOpen(false)}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={submitting}
                  label={submitting ? "Adding" : "Save member"}
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
