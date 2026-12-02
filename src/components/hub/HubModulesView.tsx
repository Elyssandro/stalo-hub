import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArrowDownToLine, ClipboardCheck, FolderKanban, Images, Play, Plus, Trash2, Upload, Workflow } from 'lucide-react';

type Section = 'workspace' | 'flow' | 'proof' | 'assets';
type Task = { id: string; title: string; done: boolean };
type Project = { id: string; name: string; status: 'active' | 'paused' | 'done'; tasks: Task[] };
type Flow = { id: string; name: string; steps: string[]; runs: number };
type CheckItem = { id: string; label: string; done: boolean };
type Review = { id: string; title: string; status: 'review' | 'approved' | 'changes'; notes: string; checks: CheckItem[] };
type Asset = { id: string; name: string; type: string; size: number; dataUrl: string };
type Store = { projects?: Project[]; flows?: Flow[]; reviews?: Review[]; assets?: Asset[] };
const KEY = 'stalo-hub:modules:v1';
const id = () => crypto.randomUUID();
const load = (): Store => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const initial = load();
const titles: Record<Section, string> = { workspace: 'STALO WORKSPACE', flow: 'STALO FLOW', proof: 'STALO PROOF', assets: 'STALO ASSETS' };

export function HubModulesView({ section }: { section: Section }) {
  const [projects, setProjects] = useState<Project[]>(initial.projects || []);
  const [flows, setFlows] = useState<Flow[]>(initial.flows || []);
  const [reviews, setReviews] = useState<Review[]>(initial.reviews || []);
  const [assets, setAssets] = useState<Asset[]>(initial.assets || []);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify({ projects, flows, reviews, assets })); }, [projects, flows, reviews, assets]);

  const addProject = () => {
    const name = prompt('Nome do projeto:')?.trim();
    if (name) setProjects(v => [{ id: id(), name, status: 'active', tasks: [] }, ...v]);
  };
  const addTask = (projectId: string) => {
    const title = prompt('Nome da tarefa:')?.trim();
    if (title) setProjects(v => v.map(p => p.id === projectId ? { ...p, tasks: [...p.tasks, { id: id(), title, done: false }] } : p));
  };
  const addFlow = () => {
    const name = prompt('Nome do fluxo:')?.trim();
    if (!name) return;
    const raw = prompt('Etapas, uma por linha:', 'Receber pedido\nConferir arquivos\nProduzir\nRevisar\nEntregar') || '';
    const steps = raw.split('\n').map(s => s.trim()).filter(Boolean);
    if (steps.length) setFlows(v => [{ id: id(), name, steps, runs: 0 }, ...v]);
  };
  const addReview = () => {
    const title = prompt('Nome da peça ou trabalho:')?.trim();
    if (!title) return;
    const checks = ['Texto e ortografia', 'Imagens e resolução', 'Medidas e sangria', 'Cores e acabamento', 'Arquivo final'].map(label => ({ id: id(), label, done: false }));
    setReviews(v => [{ id: id(), title, status: 'review', notes: '', checks }, ...v]);
  };
  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    const accepted = Array.from(files).filter(f => f.size <= 5 * 1024 * 1024);
    const skipped = files.length - accepted.length;
    const added: Asset[] = await Promise.all(accepted.map(file => new Promise<Asset>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ id: id(), name: file.name, type: file.type || 'application/octet-stream', size: file.size, dataUrl: String(reader.result) });
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    })));
    setAssets(v => [...added, ...v]);
    setMessage(`${added.length} arquivo(s) adicionados.${skipped ? ` ${skipped} ignorado(s) por exceder 5 MB.` : ''}`);
  };
  const filteredAssets = useMemo(() => assets.filter(a => a.name.toLowerCase().includes(query.toLowerCase())), [assets, query]);
  const download = (asset: Asset) => { const a = document.createElement('a'); a.href = asset.dataUrl; a.download = asset.name; a.click(); };

  return <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="text-xs font-bold tracking-[.22em] text-cyan-500">STALO HUB / MÓDULOS</p><h1 className="mt-2 text-3xl font-black">{titles[section]}</h1><p className="mt-2 text-sm text-[var(--muted)]">{section === 'workspace' ? 'Organize projetos, tarefas e entregas.' : section === 'flow' ? 'Padronize processos com fluxos reutilizáveis.' : section === 'proof' ? 'Revise trabalhos e registre aprovações.' : 'Biblioteca local de arquivos e recursos.'}</p></div>
      <span className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-3 text-xs text-emerald-500">● Dados salvos neste navegador</span>
    </header>
    {message && <div className="flex justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">{message}<button onClick={() => setMessage('')}>Fechar</button></div>}

    {section === 'workspace' && <>
      <SectionBar title="Projetos" action="Novo projeto" onClick={addProject}/>
      {!projects.length ? <Empty icon={<FolderKanban/>} title="Seu espaço está livre" text="Crie um projeto para organizar tarefas e acompanhar o andamento."/> :
      <div className="grid gap-4 md:grid-cols-2">{projects.map(p => <article key={p.id} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-5">
        <div className="flex justify-between gap-3"><h3 className="text-lg font-bold">{p.name}</h3><button title="Excluir projeto" onClick={() => setProjects(v => v.filter(x => x.id !== p.id))}><Trash2 size={16}/></button></div>
        <div className="flex items-center justify-between text-xs"><span>{p.tasks.filter(t => t.done).length}/{p.tasks.length} tarefas concluídas</span><select className="hub-field" value={p.status} onChange={e => setProjects(v => v.map(x => x.id === p.id ? { ...x, status: e.target.value as Project['status'] } : x))}><option value="active">Em andamento</option><option value="paused">Pausado</option><option value="done">Concluído</option></select></div>
        <div className="h-2 overflow-hidden rounded-full bg-[var(--surface)]"><div className="h-full bg-cyan-500" style={{ width: `${p.tasks.length ? p.tasks.filter(t => t.done).length / p.tasks.length * 100 : 0}%` }}/></div>
        {p.tasks.map(t => <label key={t.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={t.done} onChange={e => setProjects(v => v.map(x => x.id === p.id ? { ...x, tasks: x.tasks.map(y => y.id === t.id ? { ...y, done: e.target.checked } : y) } : x))}/><span className={t.done ? 'line-through opacity-50' : ''}>{t.title}</span></label>)}
        <button className="text-sm font-semibold text-cyan-500" onClick={() => addTask(p.id)}>+ Adicionar tarefa</button>
      </article>)}</div>}
    </>}

    {section === 'flow' && <>
      <SectionBar title="Fluxos de trabalho" action="Criar fluxo" onClick={addFlow}/>
      {!flows.length ? <Empty icon={<Workflow/>} title="Nenhum fluxo criado" text="Crie uma sequência de etapas para padronizar processos recorrentes."/> :
      <div className="grid gap-4 md:grid-cols-2">{flows.map(f => <article key={f.id} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-5">
        <div className="flex justify-between"><div><h3 className="font-bold">{f.name}</h3><p className="text-xs text-[var(--muted)]">{f.runs} execução(ões) registradas</p></div><button onClick={() => setFlows(v => v.filter(x => x.id !== f.id))}><Trash2 size={16}/></button></div>
        <ol className="space-y-2">{f.steps.map((step, i) => <li key={i} className="flex items-center gap-3 text-sm"><span className="grid h-6 w-6 place-items-center rounded-full bg-cyan-500/10 text-xs font-bold text-cyan-500">{i + 1}</span>{step}</li>)}</ol>
        <button className="hub-primary-btn" onClick={() => { setFlows(v => v.map(x => x.id === f.id ? { ...x, runs: x.runs + 1 } : x)); setMessage(`Execução de “${f.name}” registrada. O fluxo é manual nesta versão.`); }}><Play size={15}/> Registrar execução</button>
      </article>)}</div>}
      <p className="text-xs text-[var(--muted)]">Os fluxos organizam e registram execuções manuais. Ainda não disparam ações externas automaticamente.</p>
    </>}

    {section === 'proof' && <>
      <SectionBar title="Revisões e aprovações" action="Nova revisão" onClick={addReview}/>
      {!reviews.length ? <Empty icon={<ClipboardCheck/>} title="Nenhuma revisão aberta" text="Crie uma revisão e use o checklist antes de entregar uma arte."/> :
      <div className="space-y-4">{reviews.map(r => <article key={r.id} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">{r.title}</h3><p className="text-xs text-[var(--muted)]">{r.checks.filter(c => c.done).length}/{r.checks.length} verificações concluídas</p></div><div className="flex gap-2"><select className="hub-field" value={r.status} onChange={e => setReviews(v => v.map(x => x.id === r.id ? { ...x, status: e.target.value as Review['status'] } : x))}><option value="review">Em revisão</option><option value="approved">Aprovado</option><option value="changes">Solicitar ajustes</option></select><button onClick={() => setReviews(v => v.filter(x => x.id !== r.id))}><Trash2 size={16}/></button></div></div>
        <div className="grid gap-2 sm:grid-cols-2">{r.checks.map(c => <label key={c.id} className="flex items-center gap-2 rounded-xl bg-[var(--surface)] p-3 text-sm"><input type="checkbox" checked={c.done} onChange={e => setReviews(v => v.map(x => x.id === r.id ? { ...x, checks: x.checks.map(y => y.id === c.id ? { ...y, done: e.target.checked } : y) } : x))}/>{c.label}</label>)}</div>
        <textarea className="hub-field min-h-20 w-full" placeholder="Observações da revisão..." value={r.notes} onChange={e => setReviews(v => v.map(x => x.id === r.id ? { ...x, notes: e.target.value } : x))}/>
      </article>)}</div>}
    </>}

    {section === 'assets' && <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Biblioteca de recursos</h2><div className="flex flex-wrap gap-2"><input className="hub-field" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar arquivo..."/><button className="hub-primary-btn" onClick={() => fileInput.current?.click()}><Upload size={16}/> Adicionar arquivos</button><input ref={fileInput} type="file" multiple className="hidden" onChange={e => { void addFiles(e.target.files); e.currentTarget.value = ''; }}/></div></div>
      {!filteredAssets.length ? <Empty icon={<Images/>} title="Sua biblioteca está vazia" text="Adicione arquivos de até 5 MB. Eles ficam guardados localmente neste navegador."/> :
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{filteredAssets.map(a => <article key={a.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-4"><span className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-500/10 text-cyan-500"><Archive size={20}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{a.name}</p><p className="text-xs text-[var(--muted)]">{a.size < 1024 ? `${a.size} B` : `${(a.size / 1024).toFixed(1)} KB`}</p></div><button title="Baixar arquivo" className="text-cyan-500" onClick={() => download(a)}><ArrowDownToLine size={17}/></button><button title="Excluir arquivo" onClick={() => setAssets(v => v.filter(x => x.id !== a.id))}><Trash2 size={16}/></button></article>)}</div>}
      <p className="text-xs text-[var(--muted)]">Armazenamento local do navegador. Limite de 5 MB por arquivo nesta versão. Exporte seus arquivos importantes para não depender dos dados do navegador.</p>
    </>}
  </div>;
}

function SectionBar({ title, action, onClick }: { title: string; action: string; onClick: () => void }) {
  return <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{title}</h2><button onClick={onClick} className="hub-primary-btn"><Plus size={16}/>{action}</button></div>;
}
function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <div className="rounded-2xl border border-dashed border-[var(--border)] p-10 text-center"><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--surface)] text-cyan-500">{icon}</div><h3 className="font-bold">{title}</h3><p className="mt-1 text-sm text-[var(--muted)]">{text}</p></div>;
}
