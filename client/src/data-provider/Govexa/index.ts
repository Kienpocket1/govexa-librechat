/* GOVEXA: React Query cho Phối hợp, Định kỳ, Trao đổi, Thông báo, Phòng ban. */
import { QueryKeys, govexaService as api } from 'librechat-data-provider';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  TGovexaTaskScope,
  TGovexaTaskStatus,
  TGovexaCreateTask,
  TGovexaCreateRecurring,
} from 'librechat-data-provider';

const COUNTS_POLL_MS = 30_000;
const THREADS_POLL_MS = 15_000;
const MESSAGES_POLL_MS = 5_000;

export const useGovexaMe = () => useQuery([QueryKeys.govexaMe], api.me, { staleTime: 60_000 });
export const useGovexaUsers = () =>
  useQuery([QueryKeys.govexaUsers], api.users, { staleTime: 5 * 60_000 });
export const useGovexaCounts = () =>
  useQuery([QueryKeys.govexaCounts], api.counts, { refetchInterval: COUNTS_POLL_MS });
export const useGovexaAttention = () =>
  useQuery([QueryKeys.govexaAttention], api.attention, { refetchInterval: COUNTS_POLL_MS });
export const useGovexaDepartments = () => useQuery([QueryKeys.govexaDepartments], api.departments);
export const useGovexaTasks = (scope: TGovexaTaskScope) =>
  useQuery([QueryKeys.govexaTasks, scope], () => api.tasks(scope));
export const useGovexaTask = (id: string | null) =>
  useQuery([QueryKeys.govexaTasks, 'id', id], () => api.task(id ?? ''), {
    enabled: id != null,
    retry: false,
  });
export const useGovexaTaskMessages = (id: string | null) =>
  useQuery([QueryKeys.govexaTaskMessages, id], () => api.taskMessages(id ?? ''), {
    enabled: id != null,
    refetchInterval: MESSAGES_POLL_MS,
  });
export const useGovexaRecurring = () => useQuery([QueryKeys.govexaRecurring], api.recurring);
export const useGovexaThreads = () =>
  useQuery([QueryKeys.govexaThreads], api.threads, { refetchInterval: THREADS_POLL_MS });
export const useGovexaThreadMessages = (id: string | null) =>
  useQuery([QueryKeys.govexaThreadMessages, id], () => api.threadMessages(id ?? ''), {
    enabled: id != null,
    refetchInterval: MESSAGES_POLL_MS,
  });
export const useGovexaNotifications = (enabled: boolean) =>
  useQuery([QueryKeys.govexaNotifications], api.notifications, { enabled });

/** Sau mỗi thay đổi về việc: làm mới danh sách việc, việc cần chú ý và các con số. */
function useInvalidateTasks() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries([QueryKeys.govexaTasks]),
      qc.invalidateQueries([QueryKeys.govexaAttention]),
      qc.invalidateQueries([QueryKeys.govexaCounts]),
    ]);
}

export const useGovexaCreateTask = () => {
  const invalidate = useInvalidateTasks();
  return useMutation((body: TGovexaCreateTask) => api.createTask(body), { onSuccess: invalidate });
};

export const useGovexaUpdateTask = () => {
  const invalidate = useInvalidateTasks();
  return useMutation(
    ({ id, status }: { id: string; status: TGovexaTaskStatus }) => api.updateTask(id, { status }),
    { onSuccess: invalidate },
  );
};

export const useGovexaPostTaskMessage = (taskId: string) => {
  const qc = useQueryClient();
  return useMutation((text: string) => api.postTaskMessage(taskId, text), {
    onSuccess: () => qc.invalidateQueries([QueryKeys.govexaTaskMessages, taskId]),
  });
};

export const useGovexaCreateRecurring = () => {
  const qc = useQueryClient();
  return useMutation((body: TGovexaCreateRecurring) => api.createRecurring(body), {
    onSuccess: () => qc.invalidateQueries([QueryKeys.govexaRecurring]),
  });
};

export const useGovexaToggleRecurring = () => {
  const qc = useQueryClient();
  return useMutation(
    ({ id, enabled }: { id: string; enabled: boolean }) => api.updateRecurring(id, { enabled }),
    { onSuccess: () => qc.invalidateQueries([QueryKeys.govexaRecurring]) },
  );
};

export const useGovexaCreateThread = () => {
  const qc = useQueryClient();
  return useMutation((body: { memberIds: string[]; name?: string }) => api.createThread(body), {
    onSuccess: () => qc.invalidateQueries([QueryKeys.govexaThreads]),
  });
};

export const useGovexaPostThreadMessage = (threadId: string | null) => {
  const qc = useQueryClient();
  return useMutation((text: string) => api.postThreadMessage(threadId ?? '', text), {
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries([QueryKeys.govexaThreadMessages, threadId]),
        qc.invalidateQueries([QueryKeys.govexaThreads]),
      ]),
  });
};

export const useGovexaReadNotifications = () => {
  const qc = useQueryClient();
  return useMutation((ids?: string[]) => api.readNotifications(ids), {
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries([QueryKeys.govexaNotifications]),
        qc.invalidateQueries([QueryKeys.govexaCounts]),
      ]),
  });
};

export const useGovexaDepartmentMutations = () => {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries([QueryKeys.govexaDepartments]);
  return {
    create: useMutation(
      (body: { name: string; description?: string }) => api.createDepartment(body),
      {
        onSuccess: refresh,
      },
    ),
    setMembers: useMutation(
      ({ id, memberIds, leaderIds }: { id: string; memberIds: string[]; leaderIds: string[] }) =>
        api.setDepartmentMembers(id, { memberIds, leaderIds }),
      { onSuccess: refresh },
    ),
    remove: useMutation((id: string) => api.deleteDepartment(id), { onSuccess: refresh }),
  };
};
