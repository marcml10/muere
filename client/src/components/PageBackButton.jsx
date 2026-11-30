const PageBackButton = ({
  onBack,
  disabled = false,
  compact = false,
  label = 'Back',
  className = '',
}) => {
  const isDisabled = disabled || typeof onBack !== 'function';

  return (
    <button
      type="button"
      onClick={() => onBack?.()}
      disabled={isDisabled}
      aria-label="Go back to previous page"
      title={isDisabled ? 'No previous page' : 'Back to previous page'}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-zinc-900/12 bg-white/90 text-am-text shadow-xs transition-colors hover:bg-zinc-900/[0.07] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white/90 ${
        compact ? 'h-10 w-10 p-0 text-[16px]' : 'h-9 gap-1.5 px-3.5 text-[13px] font-medium'
      } ${className}`.trim()}
    >
      <i className="bi bi-chevron-left" aria-hidden="true" />
      {!compact && <span>{label}</span>}
    </button>
  );
};

export default PageBackButton;
