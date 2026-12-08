"use client";

import * as React from "react";
import Script from "next/script";
import type { QuizTrackingConfig } from "@/lib/quiz/types";
import {
  normalizeGoogleAdsConversionId,
  normalizeGoogleAdsConversionLabel,
  normalizeMetaPixelId,
} from "@/lib/quiz/tracking";

type TrackingWindow = Window & {
  fbq?: (...args: unknown[]) => void;
  gtag?: (...args: unknown[]) => void;
};

export function TrackingPixels({
  quizId,
  config,
  active,
  completed,
  isPreview,
}: {
  quizId: string;
  config: QuizTrackingConfig;
  active: boolean;
  completed: boolean;
  isPreview: boolean;
}) {
  const metaPixelId = normalizeMetaPixelId(config.metaPixelId);
  const googleAdsId = normalizeGoogleAdsConversionId(
    config.googleAdsConversionId
  );
  const googleAdsLabel = normalizeGoogleAdsConversionLabel(
    config.googleAdsConversionLabel
  );
  const shouldLoad = active && !isPreview;
  const completionSent = React.useRef(false);

  React.useEffect(() => {
    if (!shouldLoad || !completed || completionSent.current) return;

    const trackingWindow = window as TrackingWindow;
    if (metaPixelId) {
      trackingWindow.fbq?.("track", "Lead");
    }
    if (googleAdsId && googleAdsLabel) {
      trackingWindow.gtag?.("event", "conversion", {
        send_to: `${googleAdsId}/${googleAdsLabel}`,
      });
    }
    completionSent.current = true;
  }, [completed, googleAdsId, googleAdsLabel, metaPixelId, shouldLoad]);

  if (!shouldLoad || (!metaPixelId && !googleAdsId)) return null;

  return (
    <>
      {metaPixelId && (
        <Script
          id={`meta-pixel-${quizId}-${metaPixelId}`}
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;t.onerror=function(){console.error('Meta Pixel script failed to load.')};s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(metaPixelId)});fbq('track','PageView');`,
          }}
        />
      )}
      {googleAdsId && (
        <Script
          id={`google-ads-${quizId}-${googleAdsId}`}
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};window.gtag('js',new Date());window.gtag('config',${JSON.stringify(googleAdsId)});if(!document.querySelector('script[src^="https://www.googletagmanager.com/gtag/js"]')){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(googleAdsId)}';s.onerror=function(){console.error('Google Ads tag failed to load.')};document.head.appendChild(s)}`,
          }}
        />
      )}
    </>
  );
}
