import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { usePolling } from '@/hooks/usePolling';
import type { Task } from '@/lib/types';
import { TaskItem } from '@/components/TaskItem';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

export default function Downloads() {
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.listTasks();
      setTasks(res.items);
      setLoaded(true);
    } catch {
      /* 轮询失败静默 */
    }
  }, []);

  usePolling(load, 1500);

  async function act(fn: () => Promise<unknown>, successMsg: string) {
    try {
      await fn();
      toast('success', successMsg);
      await load();
    } catch (err) {
      toast('error', err instanceof Error ? err.message : '操作失败');
    }
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    void act(() => api.deleteTask(deleteTarget.id), '任务已删除').finally(() => setDeleteTarget(null));
  }

  const activeCount = tasks.filter((t) => t.status === 'downloading').length;
  const queuedCount = tasks.filter((t) => t.status === 'waiting' || t.status === 'parsing').length;

  return (
    <div className="animate-fade-in">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            下载中 <span className="font-semibold text-slate-800 dark:text-slate-100">{activeCount}</span> · 排队中{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-100">{queuedCount}</span>
          </p>
        </div>
        <Link to="/">
          <Button size="sm">+ 新建下载</Button>
        </Link>
      </div>

      {!loaded ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon="📥"
          title="暂无下载任务"
          description="粘贴一个视频链接开始你的第一个下载"
          action={
            <Link to="/">
              <Button size="sm">前往首页</Button>
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {tasks.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              onPause={(task) => void act(() => api.pauseTask(task.id), '已暂停')}
              onResume={(task) => void act(() => api.resumeTask(task.id), '已继续下载')}
              onCancel={(task) => void act(() => api.cancelTask(task.id), '已取消')}
              onRetry={(task) => void act(() => api.retryTask(task.id), '已重新加入队列')}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="删除任务">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          确定删除任务「{deleteTarget?.title}」吗？此操作仅删除任务记录，不会删除已下载的文件。
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            取消
          </Button>
          <Button variant="danger" onClick={confirmDelete}>
            删除任务
          </Button>
        </div>
      </Modal>
    </div>
  );
}
