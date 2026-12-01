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
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/50 text-white transition-colors hover:bg-[#282828] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-black/50 ${
        compact ? 'h-9 w-9 p-0 text-[15px]' : 'h-9 gap-1.5 px-3.5 text-[13px] font-semibold'
      } ${className}`.trim()}
    >
      <i className="bi bi-chevron-left" aria-hidden="true" />
      {!compact && <span>{label}</span>}
    </button>
  );
};

export default PageBackButton;
