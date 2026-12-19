import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  dark?: boolean;
}

export function Logo({ to = '/', size = 'md', dark = false }: LogoProps) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <div
        className={`${iconSize} rounded-xl bg-emerald-600 flex items-center justify-center shadow-sm shadow-emerald-600/20 transition-transform duration-200 group-hover:scale-105`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5 text-white"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3c-4.5 2.2-7 6-7 10a7 7 0 0 0 14 0c0-4-2.5-7.8-7-10Z" />
          <path d="M12 10v7" />
          <path d="m9 13 3-3 3 3" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-bold tracking-tight ${
            dark ? 'text-white' : 'text-slate-900'
          }`}
        >
          EcoSort <span className="text-emerald-600">AI</span>
        </span>
      </div>
    </Link>
  );
}
