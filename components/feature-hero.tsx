import type { ReactNode } from "react";
import type { FeatureThemeName } from "@/lib/feature-themes";
import { featureThemes } from "@/lib/feature-themes";
import { FeatureIllustration, type FeatureIllustrationName } from "@/components/feature-illustrations";
import { PageContainer } from "@/components/ui/layout";

type HeroProps = {
  title: string;
  eyebrow?: string;
  description?: string;
  theme: FeatureThemeName;
  illustration: FeatureIllustrationName;
  actions?: ReactNode;
  status?: ReactNode;
  sourceInfo?: ReactNode;
  icon?: ReactNode;
};

function Hero({
  compact = false,
  title,
  eyebrow,
  description,
  theme,
  illustration,
  actions,
  status,
  sourceInfo,
  icon,
}: HeroProps & { compact?: boolean }) {
  const tokens = featureThemes[theme];
  const trimmedEyebrow = eyebrow?.trim() || "";
  const trimmedTitle = title.trim();
  const showEyebrow = Boolean(trimmedEyebrow && trimmedEyebrow !== trimmedTitle);

  return (
    <PageContainer
      as="section"
      className={`jshs-feature-hero is-${theme}${compact ? " is-compact" : ""}`}
      style={
        {
          "--feature-primary": tokens.primary,
          "--feature-primary-hover": tokens.primaryHover,
          "--feature-surface": tokens.surface,
          "--feature-surface-strong": tokens.surfaceStrong,
          "--feature-surface-gradient": tokens.surfaceGradient,
          "--feature-border": tokens.border,
          "--feature-glow-border": tokens.glowBorder,
          "--feature-text": tokens.text,
          "--feature-accent": tokens.illustrationAccent,
        } as React.CSSProperties
      }
    >
      <div className="jshs-feature-hero-copy">
        {showEyebrow ? (
          <div className="stitch-hero-eyebrow text-xs font-bold tracking-tight text-[var(--feature-primary)] mb-2 flex items-center gap-1.5">
            {icon ? (
              icon
            ) : (
              <span className="apple-indicator-dot shrink-0 inline-block h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            )}
            <span>{trimmedEyebrow}</span>
          </div>
        ) : null}
        <h1>{title}</h1>
        {description?.trim() ? <p className="jshs-feature-description">{description}</p> : null}
        {status || sourceInfo || actions ? (
          <div className="jshs-feature-hero-meta">
            {status}
            {sourceInfo}
            {actions}
          </div>
        ) : null}
      </div>
      <div className="jshs-feature-stage-wrap">
        <FeatureIllustration name={illustration} theme={theme} />
      </div>
    </PageContainer>
  );
}

export function FeatureHero(props: HeroProps) {
  return <Hero {...props} />;
}
export function CompactFeatureHero(props: HeroProps) {
  return <Hero {...props} compact />;
}
