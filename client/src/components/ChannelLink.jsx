const ChannelLink = ({
  name,
  channelId = null,
  trackId = null,
  onOpenChannel,
  className = '',
  fallback = 'Unknown artist',
}) => {
  const displayName = String(name || '').trim();
  const isActionable = Boolean(
    onOpenChannel && displayName && displayName !== 'Unknown artist'
  );

  if (!isActionable) {
    return <span className={className}>{displayName || fallback}</span>;
  }

  return (
    <button
      type="button"
      title={`Open ${displayName} channel`}
      onClick={(e) => {
        e.stopPropagation();
        onOpenChannel({ channelId, name: displayName, trackId });
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation();
        }
      }}
      className={`max-w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-inherit transition-colors hover:text-am-text hover:underline ${className}`}
    >
      {displayName}
    </button>
  );
};

export default ChannelLink;
