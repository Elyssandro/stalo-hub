import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { UploadCloud, FileUp, Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';

interface AnimatedFileUploadProps {
  accept?: string;
  multiple?: boolean;
  onFilesSelected: (files: FileList) => void;
  title?: string;
  subtitle?: string;
  hint?: string;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
}

/**
 * Animated file upload dropzone (Aceternity / Magic UI inspired) with spring micro-motion,
 * clear touch target on mobile, and local-processing assurance.
 */
export const AnimatedFileUpload: React.FC<AnimatedFileUploadProps> = ({
  accept,
  multiple = false,
  onFilesSelected,
  title = 'Toque ou arraste seu arquivo aqui',
  subtitle = 'Processamento 100% local com máxima fidelidade',
  hint,
  disabled = false,
  className,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || disabled) return;
    onFilesSelected(files);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <motion.div
      whileHover={disabled ? undefined : { scale: 1.005 }}
      whileTap={disabled ? undefined : { scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => !disabled && inputRef.current?.click()}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={cn(
        'group relative overflow-hidden rounded-[22px] border-2 border-dashed transition-all cursor-pointer select-none flex flex-col items-center justify-center text-center',
        compact ? 'px-4 py-6' : 'px-5 py-8 sm:py-10',
        isDragging
          ? 'border-[var(--ac,#9270E8)] bg-[var(--ac-soft)] shadow-lg'
          : 'border-slate-300/90 dark:border-[#2B436E] bg-white/80 dark:bg-[#14223D]/70 hover:border-[var(--ac,#9270E8)]/70 hover:bg-white dark:hover:bg-[#192948]/85',
        disabled && 'opacity-60 pointer-events-none',
        className
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />

      {/* Subtle animated ring glow on drag/hover */}
      <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(circle_at_50%_0%,rgba(var(--ac-rgb,146,112,232),0.14),transparent_65%)]" />

      <motion.div
        animate={isDragging ? { y: -6, scale: 1.08 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 24 }}
        className="relative z-10 w-14 h-14 rounded-2xl bg-[var(--ac-soft)] border border-[var(--ac,#9270E8)]/25 flex items-center justify-center text-[var(--ac,#9270E8)] shadow-sm mb-3"
      >
        {isDragging ? <FileUp className="w-7 h-7" /> : <UploadCloud className="w-7 h-7" />}
      </motion.div>

      <p className="relative z-10 text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100">
        {isDragging ? 'Solte para carregar agora' : title}
      </p>
      <p className="relative z-10 text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
        {subtitle}
      </p>
      {hint && (
        <span className="relative z-10 mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ac,#9270E8)] bg-[var(--ac-soft)] px-3 py-1 rounded-xl">
          <Sparkles className="w-3 h-3" />
          {hint}
        </span>
      )}
    </motion.div>
  );
};
