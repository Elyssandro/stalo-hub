import React, { useMemo, useState } from 'react';
import { RowsPhotoAlbum, type Photo } from 'react-photo-album';
import 'react-photo-album/rows.css';
import { Download, Eye, FileText, Image as ImageIcon, Layers, X } from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { StaloPanel } from '../ui/StaloGlass';

interface ArtifactPhoto extends Photo {
  artifactId: string;
  fileName: string;
  toolName: string;
  sizeBytes: number;
  downloadUrl: string;
}

function formatBytesShort(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Responsive recent works thumbnail gallery powered by react-photo-album.
 * Displays exported images from the current session with lightbox preview + download,
 * and clean cards for PDF/ZIP files — strictly preserving artwork fidelity (data-glass-skip).
 */
export const RecentWorksGallery: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { sessionArtifacts, navigateSection } = useHub();
  const [previewArt, setPreviewArt] = useState<ArtifactPhoto | null>(null);

  const imagePhotos = useMemo<ArtifactPhoto[]>(() => {
    return sessionArtifacts
      .filter((a) => Boolean(a.thumbnailUrl))
      .slice(0, compact ? 6 : 16)
      .map((art, idx) => ({
        src: art.thumbnailUrl!,
        width: idx % 3 === 0 ? 4 : 3,
        height: idx % 2 === 0 ? 3 : 4,
        alt: art.fileName,
        title: `${art.fileName} · ${art.toolName}`,
        artifactId: art.id,
        fileName: art.fileName,
        toolName: art.toolName,
        sizeBytes: art.sizeBytes,
        downloadUrl: art.downloadUrl,
      }));
  }, [sessionArtifacts, compact]);

  const docArtifacts = useMemo(
    () => sessionArtifacts.filter((a) => !a.thumbnailUrl).slice(0, compact ? 4 : 8),
    [sessionArtifacts, compact]
  );

  if (sessionArtifacts.length === 0) {
    return (
      <StaloPanel className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[var(--ac-soft)] text-[var(--ac,#9270E8)] flex items-center justify-center shrink-0">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-[#10203A] dark:text-white tracking-tight">
              Galeria de trabalhos recentes
            </h3>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5 leading-relaxed">
              Imagens, cartões, PDFs e pacotes exportados nesta sessão aparecem organizados automaticamente aqui para visualização rápida e download.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigateSection('imagens_design')}
          className="shrink-0 min-h-[40px] px-3.5 rounded-xl bg-[var(--ac-soft)] hover:bg-[var(--ac,#9270E8)] hover:text-white text-xs font-bold text-[var(--ac,#9270E8)] transition-colors cursor-pointer"
        >
          Abrir Imagens & Design
        </button>
      </StaloPanel>
    );
  }

  return (
    <StaloPanel className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-[#10203A] dark:text-white tracking-tight">
            Galeria de trabalhos recentes
          </h3>
          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5 tabular-nums">
            {sessionArtifacts.length} saída{sessionArtifacts.length === 1 ? '' : 's'} gerada{sessionArtifacts.length === 1 ? '' : 's'} nesta sessão
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5B6D85] dark:text-[#8DD4EB]">
          <Layers className="w-3.5 h-3.5" />
          <span>Sem alteração nas artes</span>
        </span>
      </div>

      {imagePhotos.length > 0 && (
        <div className="rounded-2xl overflow-hidden" data-glass-skip="">
          <RowsPhotoAlbum<ArtifactPhoto>
            photos={imagePhotos}
            targetRowHeight={compact ? 116 : 150}
            spacing={10}
            onClick={({ photo }) => setPreviewArt(photo)}
            render={{
              extras: (_, { photo }) => (
                <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent flex items-end justify-between gap-1.5 opacity-0 hover:opacity-100 transition-opacity">
                  <span className="text-[10px] font-bold text-white truncate">
                    {photo.fileName}
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <span className="w-6 h-6 rounded-lg bg-white/20 backdrop-blur-sm text-white flex items-center justify-center">
                      <Eye className="w-3 h-3" />
                    </span>
                  </span>
                </div>
              ),
            }}
          />
        </div>
      )}

      {docArtifacts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {docArtifacts.map((art) => (
            <a
              key={art.id}
              href={art.downloadUrl}
              download={art.fileName}
              className="group rounded-2xl bg-[#F4F9FC] dark:bg-[#162544]/90 border border-[#DCEEF7] dark:border-[#273C63] hover:border-[var(--ac,#9270E8)] p-3 flex items-center gap-2.5 transition-all min-w-0"
            >
              <div className="w-9 h-9 rounded-xl bg-[#DDF2FA] dark:bg-[#8DD4EB]/18 text-[#14658A] dark:text-[#8DD4EB] flex flex-col items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#10203A] dark:text-white truncate">
                  {art.fileName}
                </p>
                <p className="text-[10px] text-[#5B6D85] dark:text-[#9FB4CF] truncate font-mono tabular-nums">
                  {formatBytesShort(art.sizeBytes)}
                </p>
              </div>
              <Download className="w-3.5 h-3.5 text-[var(--ac,#9270E8)] shrink-0 opacity-75 group-hover:opacity-100" />
            </a>
          ))}
        </div>
      )}

      {/* Lightbox Preview (Artwork strictly isolated with data-glass-skip) */}
      {previewArt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pré-visualização de ${previewArt.fileName}`}
          className="fixed inset-0 z-[220] bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-4"
          onClick={() => setPreviewArt(null)}
        >
          <div
            className="w-full max-w-4xl rounded-3xl bg-[#0e1930] border border-white/15 overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{previewArt.fileName}</p>
                <p className="text-[11px] text-slate-300 truncate">
                  {previewArt.toolName} · {formatBytesShort(previewArt.sizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewArt.downloadUrl}
                  download={previewArt.fileName}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[var(--ac,#9270E8)] hover:opacity-90 text-white text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewArt(null)}
                  aria-label="Fechar pré-visualização"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 preview-mat flex items-center justify-center" data-glass-skip="">
              <img
                src={previewArt.src}
                alt={previewArt.fileName}
                data-glass-skip=""
                className="max-h-[72dvh] max-w-full object-contain rounded-lg paper-shadow"
              />
            </div>
          </div>
        </div>
      )}
    </StaloPanel>
  );
};
