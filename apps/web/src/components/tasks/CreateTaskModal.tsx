import React, { useState } from 'react';
import { X, CheckCircle2, AlertCircle, Loader2, Calendar, User, Flag } from 'lucide-react';
import { TaskStatus, TaskPriority, ProjectMemberDetail } from '@taskflow/shared';
import { createTaskSchema } from '@taskflow/validation';
import { useCreateTaskMutation } from '../../hooks/queries/useTasks';
import { Select } from '../ui/Select';

interface CreateTaskModalProps {
  organizationId: string;
  projectId: string;
  projectKey: string;
  members: ProjectMemberDetail[];
  isOpen: boolean;
  initialStatus?: TaskStatus;
  onClose: () => void;
  onCreated: () => void;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  organizationId,
  projectId,
  projectKey,
  members,
  isOpen,
  initialStatus,
  onClose,
  onCreated,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(initialStatus || TaskStatus.TODO);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const createTaskMutation = useCreateTaskMutation(organizationId, projectId);
  const isSubmitting = createTaskMutation.isPending;

  React.useEffect(() => {
    if (isOpen) {
      if (initialStatus) {
        setStatus(initialStatus);
      }
      setTitle('');
      setDescription('');
      setPriority(TaskPriority.MEDIUM);
      setAssigneeId('');
      setDueDate('');
      setError(null);
    }
  }, [isOpen, initialStatus]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      assigneeId: assigneeId || null,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
    };

    const validation = createTaskSchema.safeParse(payload);
    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      setError(firstIssue?.message || 'Invalid task input');
      return;
    }

    try {
      await createTaskMutation.mutateAsync(payload);
      onCreated();
      handleClose();
    } catch (err: unknown) {
      const apiErr = err as { message?: string };
      setError(apiErr.message || 'Failed to create task');
    }
  };

  const handleClose = () => {
    setTitle('');
    setDescription('');
    setStatus(TaskStatus.TODO);
    setPriority(TaskPriority.MEDIUM);
    setAssigneeId('');
    setDueDate('');
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-taskflow-card border border-taskflow-border rounded-lg shadow-2xl shadow-elevation-1">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-taskflow-border bg-taskflow-surface/50 rounded-t-lg">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 text-xs font-mono font-semibold bg-taskflow-accent-subtle text-taskflow-accent border border-taskflow-accent rounded-md">
              {projectKey}
            </span>
            <h2 className="text-lg font-semibold text-white">Create New Task</h2>
          </div>
          <button
            onClick={handleClose}
            className="p-1 text-taskflow-muted hover:text-white rounded-lg hover:bg-taskflow-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-md">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-medium text-taskflow-text-dim uppercase tracking-wider mb-1.5">
              Task Title <span className="text-taskflow-accent">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Implement user authentication middleware"
              className="w-full px-3.5 py-2.5 bg-taskflow-surface border border-taskflow-border rounded-md text-white placeholder-taskflow-muted focus:outline-none focus:border-taskflow-accent focus:ring-1 focus:ring-taskflow-accent transition-colors text-sm"
              maxLength={200}
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-taskflow-text-dim uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Provide context, acceptance criteria, or implementation details..."
              rows={3}
              className="w-full px-3.5 py-2.5 bg-taskflow-surface border border-taskflow-border rounded-md text-white placeholder-taskflow-muted focus:outline-none focus:border-taskflow-accent focus:ring-1 focus:ring-taskflow-accent transition-colors text-sm resize-none"
              maxLength={5000}
            />
          </div>

          {/* Grid: Status & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-taskflow-text-dim uppercase tracking-wider mb-1.5">
                Status
              </label>
              <Select
                value={status}
                onChange={e => setStatus(e.target.value as TaskStatus)}
                maxHeight="max-h-32"
                className="w-full px-3.5 py-2.5 bg-taskflow-surface border border-taskflow-border rounded-md text-white focus:outline-none focus:border-taskflow-accent focus:ring-1 focus:ring-taskflow-accent text-sm cursor-pointer"
              >
                <option value={TaskStatus.TODO}>To Do</option>
                <option value={TaskStatus.IN_PROGRESS}>In Progress</option>
                <option value={TaskStatus.IN_REVIEW}>In Review</option>
                <option value={TaskStatus.DONE}>Done</option>
                <option value={TaskStatus.BACKLOG}>Backlog</option>
                <option value={TaskStatus.BLOCKED}>Blocked</option>
                <option value={TaskStatus.CANCELLED}>Cancelled</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-medium text-taskflow-text-dim uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-amber-400" />
                Priority
              </label>
              <Select
                value={priority}
                onChange={e => setPriority(e.target.value as TaskPriority)}
                maxHeight="max-h-32"
                className="w-full px-3.5 py-2.5 bg-taskflow-surface border border-taskflow-border rounded-md text-white focus:outline-none focus:border-taskflow-accent focus:ring-1 focus:ring-taskflow-accent text-sm cursor-pointer"
              >
                <option value={TaskPriority.LOW}>Low</option>
                <option value={TaskPriority.MEDIUM}>Medium</option>
                <option value={TaskPriority.HIGH}>High</option>
                <option value={TaskPriority.URGENT}>Urgent</option>
              </Select>
            </div>
          </div>

          {/* Grid: Assignee & Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-taskflow-text-dim uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-taskflow-accent" />
                Assignee
              </label>
              <Select
                value={assigneeId}
                onChange={e => setAssigneeId(e.target.value)}
                maxHeight="max-h-32"
                className="w-full px-3.5 py-2.5 bg-taskflow-surface border border-taskflow-border rounded-md text-white focus:outline-none focus:border-taskflow-accent focus:ring-1 focus:ring-taskflow-accent text-sm cursor-pointer"
              >
                <option value="">Unassigned</option>
                {members.map(m => (
                  <option key={m.userId} value={m.userId}>
                    {m.user.name} ({m.role})
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-xs font-medium text-taskflow-text-dim uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-taskflow-surface border border-taskflow-border rounded-md text-white focus:outline-none focus:border-taskflow-accent focus:ring-1 focus:ring-taskflow-accent text-sm"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-taskflow-border">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-sm font-medium text-taskflow-muted hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !title.trim()}
              className="flex items-center gap-2 px-5 py-2.5 bg-taskflow-surface hover: hover: text-white font-medium text-sm rounded-md transition-all shadow-lg shadow-elevation-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Create Task</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
