import type { ServiceKey } from "../lib/services";

const PATHS: Record<ServiceKey, React.ReactNode> = {
  FLIGHT:      <path d="m3 21 8-8-6-2-2 2-2-1 3-4 9 1 6-6a2 2 0 0 1 3 3l-6 6 1 9-4 3-1-2 2-2-2-6-8 8Z" />,
  HOTEL:       <path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16M2 21h20M9 21v-5h6v5M8 7h1m6 0h1M8 11h1m6 0h1" />,
  UMRAH_HOTEL: <><path d="M5 21V10l7-5 7 5v11" /><path d="M2 21h20M10 21v-5a2 2 0 0 1 4 0v5" /><path d="M12 2v3" /><circle cx="12" cy="10.5" r="1.5" /></>,
  TRANSFER:    <><path d="M5 17H3v-5l2-5h11l3 5h2v5h-2" /><circle cx="7.5" cy="17.5" r="2" /><circle cx="16.5" cy="17.5" r="2" /><path d="M9.5 17h5M5 12h14" /></>,
  CAR_RENTAL:  <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2" /><path d="M12 3v7m-7.8 4.5 6-2.5m11.6 2.5-6-2.5" /></>,
  HOLIDAY:     <><path d="M12 21V11" /><path d="M5 11a7 7 0 0 1 14 0Z" /><path d="M3 21h18" /></>,
  VISA:        <><rect x="5" y="2" width="14" height="20" rx="2" /><circle cx="12" cy="10" r="3" /><path d="M9 16h6" /></>,
  INSURANCE:   <><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z" /><path d="m9 12 2 2 4-4" /></>,
};

export default function ServiceIcon({ service, size = 26 }: { service: ServiceKey; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[service]}</svg>
  );
}
