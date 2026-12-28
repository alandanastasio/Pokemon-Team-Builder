import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  Layers,
  Upload,
  X,
} from 'lucide-react';
import type { BattleFormat, ChampionsReferenceData } from '../types/champions';
import type { Team, TeamMember } from '../types/team';
import {
  exportTeamToJson,
  exportTeamToText,
  parseImportInput,
  type TextExportMode,
} from '../utils/importExport';
import { getEffectiveForm, getSpriteUrl } from '../utils/pokemon';

type ExportFormat = TextExportMode | 'json';

interface ImportExportModalProps {
  open: boolean;
  team?: Team;
  reference: ChampionsReferenceData | null;
  onClose: () => void;
  onReplaceMembers?: (members: TeamMember[]) => void;
  onImportTeam?: (name: string, format: BattleFormat, members: TeamMember[]) => void;
  onImportBundle?: (teams: Team[]) => void;
}

function slugifyFilename(name: string): string {
  const clean = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'equipo';
}

function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ImportExportModal({
  open,
  team,
  reference,
  onClose,
  onReplaceMembers,
  onImportTeam,
  onImportBundle,
}: ImportExportModalProps) {
  const isEditorMode = Boolean(team);
  const [activeTab, setActiveTab] = useState<'export' | 'import'>(
    isEditorMode ? 'export' : 'import'
  );
  const [exportFormat, setExportFormat] = useState<ExportFormat>('champions');
  const [copied, setCopied] = useState(false);

  const [importText, setImportText] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamFormat, setTeamFormat] = useState<BattleFormat>('doubles');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveTab(isEditorMode ? 'export' : 'import');
    setCopied(false);
    setImportText('');
    setTeamName('');
    setTeamFormat(team?.format ?? 'doubles');
  }, [open, isEditorMode, team?.format]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const exportedContent = useMemo(() => {
    if (!team || !reference) return '';
    if (exportFormat === 'json') return exportTeamToJson(team);
    return exportTeamToText(team, reference, exportFormat);
  }, [team, reference, exportFormat]);

  const parseResult = useMemo(() => {
    if (!reference || !importText.trim()) return null;
    return parseImportInput(importText, reference);
  }, [importText, reference]);

  useEffect(() => {
    if (!parseResult || isEditorMode) return;
    if (parseResult.suggestedName && !teamName.trim()) {
      setTeamName(parseResult.suggestedName);
    }
    if (parseResult.suggestedFormat) {
      setTeamFormat(parseResult.suggestedFormat);
    }
  }, [parseResult, isEditorMode, teamName]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!exportedContent) return;
    const ok = await copyToClipboard(exportedContent);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!team || !exportedContent) return;
    const base = slugifyFilename(team.name);
    if (exportFormat === 'json') {
      downloadTextFile(exportedContent, `${base}.json`, 'application/json');
    } else {
      const suffix = exportFormat === 'champions' ? 'champions' : 'showdown';
      downloadTextFile(exportedContent, `${base}-${suffix}.txt`, 'text/plain;charset=utf-8');
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const isBundle = !isEditorMode && parseResult?.kind === 'bundle-json' && parseResult.teams.length > 1;
  const canConfirmImport = Boolean(
    parseResult &&
      !parseResult.error &&
      (isBundle ? parseResult.teams.length > 0 : parseResult.members.length > 0)
  );

  const handleConfirmImport = () => {
    if (!parseResult || parseResult.error) return;

    if (isEditorMode) {
      if (onReplaceMembers && parseResult.members.length > 0) {
        onReplaceMembers(parseResult.members);
        onClose();
      }
      return;
    }

    if (isBundle && onImportBundle) {
      onImportBundle(parseResult.teams);
      onClose();
      return;
    }

    if (onImportTeam && parseResult.members.length > 0) {
      const finalName =
        teamName.trim() || parseResult.suggestedName || 'Equipo importado';
      onImportTeam(finalName, teamFormat, parseResult.members);
      onClose();
    }
  };

  const renderMemberPreviewList = (members: TeamMember[]) => {
    if (!reference) return null;
    return (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {members.map((member, idx) => {
          const { effective } = getEffectiveForm(
            reference.pokedex,
            member.pokemonId,
            member.itemId
          );
          const item = member.itemId ? reference.items[member.itemId] : null;
          return (
            <div
              key={`${member.pokemonId}-${idx}`}
              className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#090B10]/80 px-2.5 py-2"
            >
              <img
                src={getSpriteUrl(effective, member.pokemonId)}
                alt={effective?.name ?? member.pokemonId}
                className="h-9 w-9 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-white">
                  {effective?.name ?? member.pokemonId}
                </p>
                <p className="truncate text-[10px] text-slate-400">
                  {item ? item.name : 'Sin objeto'}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-export-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#111624] shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div>
            <h2 id="import-export-title" className="text-base font-semibold text-white">
              {isEditorMode ? `Importar / Exportar · ${team?.name}` : 'Importar equipo o respaldo'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {isEditorMode
                ? 'Compatible con Champions (SPs), Pokémon Showdown / Pokepaste (EVs) y JSON.'
                : 'Pegá texto de Champions/Showdown o cargá un archivo .txt / .json.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs (editor mode only) */}
        {isEditorMode ? (
          <div className="flex border-b border-white/[0.07] px-5">
            <button
              type="button"
              onClick={() => setActiveTab('export')}
              className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${
                activeTab === 'export'
                  ? 'border-indigo-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('import')}
              className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${
                activeTab === 'import'
                  ? 'border-cyan-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Importar</span>
            </button>
          </div>
        ) : null}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {activeTab === 'export' && isEditorMode ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExportFormat('champions')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    exportFormat === 'champions'
                      ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-100'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Champions (SPs)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('showdown')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    exportFormat === 'showdown'
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Showdown (EVs)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('json')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    exportFormat === 'json'
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>JSON</span>
                </button>
              </div>

              {team && team.members.length === 0 && exportFormat !== 'json' ? (
                <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#090B10]/60 px-4 py-10 text-center text-xs text-slate-400">
                  El equipo todavía no tiene Pokémon para exportar en texto.
                </div>
              ) : (
                <textarea
                  readOnly
                  value={exportedContent}
                  rows={12}
                  spellCheck={false}
                  className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#090B10] p-3.5 font-mono text-xs leading-relaxed text-slate-200 focus:border-indigo-400/40 focus:outline-none"
                />
              )}

              {exportFormat === 'showdown' ? (
                <p className="text-[11px] text-slate-400">
                  Los SP (0–32) se convierten automáticamente a EVs equivalentes (0–252) usando{' '}
                  <span className="font-mono text-slate-300">EV = 8 × SP − 4</span> para compatibilidad con Pokepaste y Showdown.
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!exportedContent}
                  onClick={handleDownload}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{exportFormat === 'json' ? 'Descargar .json' : 'Descargar .txt'}</span>
                </button>
                <button
                  type="button"
                  disabled={!exportedContent}
                  onClick={handleCopy}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 px-4 py-2 text-xs font-medium text-white shadow-lg shadow-indigo-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {!isEditorMode && !isBundle ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
                  <div>
                    <label
                      htmlFor="import-team-name"
                      className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400"
                    >
                      Nombre del equipo
                    </label>
                    <input
                      id="import-team-name"
                      type="text"
                      maxLength={48}
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Equipo importado"
                      className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-400/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Formato
                    </span>
                    <div className="flex rounded-xl border border-white/[0.1] bg-[#090B10] p-1">
                      <button
                        type="button"
                        onClick={() => setTeamFormat('doubles')}
                        className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                          teamFormat === 'doubles'
                            ? 'bg-cyan-500/20 text-cyan-200'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Dobles
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamFormat('singles')}
                        className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                          teamFormat === 'singles'
                            ? 'bg-violet-500/20 text-violet-200'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Individuales
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="import-raw-textarea"
                  className="text-[11px] font-medium uppercase tracking-wider text-slate-400"
                >
                  Pegá texto (Champions / Showdown) o JSON
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.json,text/plain,application/json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Cargar archivo</span>
                  </button>
                </div>
              </div>

              <textarea
                id="import-raw-textarea"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={7}
                spellCheck={false}
                placeholder={`Incineroar @ Sitrus Berry\nAbility: Intimidate\nLevel: 50\nSPs: 32 HP / 4 Def / 30 SpD\nCareful Nature\n- Fake Out\n- Flare Blitz\n- Knock Off\n- Parting Shot`}
                className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#090B10] p-3 font-mono text-xs leading-relaxed text-slate-200 placeholder-slate-600 focus:border-cyan-400/50 focus:outline-none"
              />

              {/* Error */}
              {parseResult?.error ? (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{parseResult.error}</span>
                </div>
              ) : null}

              {/* Warnings */}
              {parseResult && parseResult.warnings.length > 0 ? (
                <div className="space-y-1 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                  <div className="flex items-center gap-1.5 font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Avisos ({parseResult.warnings.length})</span>
                  </div>
                  <ul className="list-disc space-y-0.5 pl-5 text-[11px] text-amber-200/90">
                    {parseResult.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Preview */}
              {parseResult && !parseResult.error ? (
                isBundle ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                      <Layers className="h-3.5 w-3.5" />
                      <span>
                        Respaldo detectado: {parseResult.teams.length} equipos listos para restaurar
                      </span>
                    </div>
                    <ul className="space-y-1.5">
                      {parseResult.teams.map((t, idx) => (
                        <li
                          key={`${t.id}-${idx}`}
                          className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#090B10]/80 px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium text-white">{t.name}</span>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {t.format === 'doubles' ? 'Dobles' : 'Individuales'} ·{' '}
                            {t.members.length}/6
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-slate-300">
                      Vista previa ({parseResult.members.length}/6 Pokémon)
                    </p>
                    {renderMemberPreviewList(parseResult.members)}
                  </div>
                )
              ) : null}

              {isEditorMode && parseResult && !parseResult.error && parseResult.members.length > 0 ? (
                <p className="text-[11px] text-amber-300/90">
                  Al confirmar se reemplazarán los Pokémon actuales de <strong>{team?.name}</strong>.
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!canConfirmImport}
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 px-4 py-2 text-xs font-medium text-white shadow-lg shadow-cyan-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {isEditorMode
                      ? 'Reemplazar equipo'
                      : isBundle
                        ? `Importar ${parseResult?.teams.length ?? 0} equipos`
                        : 'Importar equipo'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
