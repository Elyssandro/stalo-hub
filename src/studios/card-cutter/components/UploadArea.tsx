import React, { useRef, useState } from 'react';
import { Upload, FolderPlus, FileArchive, Plus, Sparkles, FileText, Image as ImageIcon } from 'lucide-react';
import { CardItem } from '../types/card';
import { extractCardsFromZip, processImageFiles } from '../utils/zipHandler';
import { toast } from '../../../components/liqui/toast';

interface UploadAreaProps {
  onAddCards: (newCards: CardItem[]) => void;
  onSetProgress: (current: number, total: number, msg: string) => void;
  onLoadSample: () => void;
  totalCards: number;
}

export const UploadArea: React.FC<UploadAreaProps> = ({
  onAddCards,
  onSetProgress,
  onLoadSample,
  totalCards,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const imagesInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    // Check if there is a ZIP file
    const zipFile = files.find(
      (f) => f.name.toLowerCase().endsWith('.zip') || f.type.includes('zip')
    );

    try {
      if (zipFile) {
        const cards = await extractCardsFromZip(zipFile, onSetProgress);
        onAddCards(cards);
      } else {
        const cards = await processImageFiles(files, onSetProgress);
        onAddCards(cards);
      }
    } catch (err: any) {
      toast.error('Erro ao processar arquivos', { description: err.message || 'Tente novamente.' });
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`relative border-2 border-dashed rounded-xl p-6 sm:p-8 transition-all text-center ${
        isDragging
          ? 'border-amber-500 bg-amber-500/10'
          : totalCards === 0
          ? 'border-neutral-700 bg-neutral-900/50 hover:border-neutral-600'
          : 'border-neutral-800 bg-neutral-900/30 hover:border-neutral-700'
      }`}
    >
      <input
        ref={imagesInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,.zip,.pdf,application/pdf"
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />
      <input
        ref={pdfInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        {...({ webkitdirectory: 'true', directory: 'true' } as any)}
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip"
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />

      <div className="max-w-xl mx-auto flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-neutral-800 border border-neutral-700/80 flex items-center justify-center text-amber-400 mb-4 shadow-inner">
          <Upload className="w-7 h-7" />
        </div>

        <h3 className="text-lg font-bold text-neutral-100 mb-1">
          {totalCards === 0 ? 'Adicione suas cartas para começar' : 'Adicionar mais cartas ao lote'}
        </h3>
        <p className="text-xs sm:text-sm text-neutral-400 mb-6 max-w-md">
          Arraste e solte arquivos aqui. Suporta imagens (<strong className="text-neutral-200">PNG, JPG, WEBP</strong>), arquivos{' '}
          <strong className="text-rose-400">PDF</strong> (páginas extraídas automaticamente em alta definição), pastas inteiras ou arquivos{' '}
          <strong className="text-neutral-200">ZIP</strong> (ex: 150+ cartas).
        </p>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => imagesInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Selecionar Imagens</span>
          </button>

          <button
            type="button"
            onClick={() => pdfInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-750 hover:text-white border border-rose-500/40 hover:border-rose-400 rounded-lg transition-colors"
          >
            <FileText className="w-4 h-4 text-rose-400" />
            <span>Importar PDF</span>
          </button>

          <button
            type="button"
            onClick={() => zipInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-750 hover:text-white border border-neutral-700 rounded-lg transition-colors"
          >
            <FileArchive className="w-4 h-4 text-amber-400" />
            <span>Importar ZIP</span>
          </button>

          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-750 hover:text-white border border-neutral-700 rounded-lg transition-colors"
          >
            <FolderPlus className="w-4 h-4 text-emerald-400" />
            <span>Importar Pasta</span>
          </button>
        </div>

        {totalCards === 0 && (
          <div className="mt-6 pt-5 border-t border-neutral-800/80 w-full flex items-center justify-center">
            <button
              type="button"
              onClick={onLoadSample}
              className="flex items-center gap-2 text-xs text-amber-400/90 hover:text-amber-300 font-medium transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Não tem cartas agora? Carregar Deck de Exemplo (9 cartas) para testar</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
