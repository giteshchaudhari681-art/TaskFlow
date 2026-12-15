import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const NotFoundPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const target = isAuthenticated ? '/dashboard' : '/';
  const label = isAuthenticated ? 'Back to Dashboard' : 'Back to Home';

  return (
    <div className="min-h-[70vh] w-full flex items-center justify-center px-6 py-16 bg-[#070707] text-[#F5F5F5]">
      <div className="max-w-md w-full border border-[#2e2924] bg-[#161310] p-8 rounded-[6px] text-center space-y-5">
        <div className="mx-auto w-11 h-11 rounded-[6px] bg-[#c45c26]/15 border border-[#c45c26]/30 flex items-center justify-center text-[#c45c26]">
          <Compass className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#c45c26]">
            404 — Not Found
          </p>
          <h1 className="font-display text-2xl text-[#f3ede4]">Page not found</h1>
          <p className="text-sm text-[#9c948a]">
            The route you requested does not exist or may have been moved.
          </p>
        </div>
        <div className="pt-2">
          <Link
            to={target}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-[4px] bg-[#c45c26] text-white hover:bg-[#d16730] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {label}
          </Link>
        </div>
      </div>
    </div>
  );
};
