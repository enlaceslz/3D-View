import { useI18n } from '../../../i18n.ts';
import { useQuery } from '../../../query-client.ts';

interface HostSnapshot {
  sampledAt: string;
  vendor: string;
  model: string;
  cpuModel: string;
  logicalCpus: number;
  usableMemoryBytes: number;
  gpus: {model: string; driver: string}[];
  disks: {model: string; bytes: number; rotational: boolean; system: boolean | null}[];
  hdmi: {name: string; status: 'connected' | 'disconnected' | 'unknown'}[];
}

async function getInventory(signal?: AbortSignal): Promise<HostSnapshot | null> {
  const response = await fetch('/api/3d-view/host-inventory', {signal, cache: 'no-store'});
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null;
  const data = await response.json() as HostSnapshot;
  return data && Array.isArray(data.gpus) && Array.isArray(data.disks) && Array.isArray(data.hdmi)
    ? data : null;
}

export function HostInventory({formatBytes}: {formatBytes: (bytes: number) => string}) {
  const {t, locale} = useI18n();
  const {data} = useQuery({
    queryKey: ['hostInventory'],
    queryFn: ({signal}) => getInventory(signal),
    refetchInterval: 60000,
  });
  const unknown = t('common.unknown');
  const sampledAt = data ? new Date(data.sampledAt) : null;
  const current = sampledAt && Date.now() - sampledAt.getTime() < 180000;

  return (
    <section className="bg-card text-card-foreground rounded-lg shadow p-4 mb-4" aria-labelledby="host-inventory-heading">
      <h3 id="host-inventory-heading" className="text-lg font-semibold mb-2">{t('system.hostInventory.title')}</h3>
      <p className="text-sm text-muted-foreground mb-3">{t('system.hostInventory.scope')}</p>
      {!data || !current || !sampledAt ? <p>{t('system.hostInventory.unavailable')}</p> : (
        <>
          <dl className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt>{t('system.hostInventory.machine')}</dt>
            <dd>{[data.vendor, data.model].filter(Boolean).join(' ') || unknown}</dd>
            <dt>{t('system.cpuModel')}</dt>
            <dd>{data.cpuModel || unknown}</dd>
            <dt>{t('system.hostInventory.logicalCpus')}</dt>
            <dd>{data.logicalCpus || unknown}</dd>
            <dt>{t('system.hostInventory.usableRam')}</dt>
            <dd>{data.usableMemoryBytes ? formatBytes(data.usableMemoryBytes) : unknown}</dd>
            <dt>GPU</dt>
            <dd>{data.gpus.map(gpu => [gpu.model, gpu.driver].filter(Boolean).join(' · ')).join('; ') || unknown}</dd>
            <dt>{t('system.hostInventory.disks')}</dt>
            <dd>{data.disks.map(disk => [
              disk.model || unknown, formatBytes(disk.bytes),
              disk.rotational ? 'HDD' : 'SSD', disk.system ? t('system.hostInventory.systemDisk') : '',
            ].filter(Boolean).join(' · ')).join('; ') || unknown}</dd>
            <dt>HDMI</dt>
            <dd>{data.hdmi.map(output => `${output.name}: ${t(`system.hostInventory.${output.status}`)}`).join('; ') || unknown}</dd>
          </dl>
          <p className="text-sm text-muted-foreground mt-3">{t('system.hostInventory.sampledAt', {time: sampledAt.toLocaleString(locale)})}</p>
        </>
      )}
    </section>
  );
}
