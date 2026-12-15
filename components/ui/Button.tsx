import React, { ButtonHTMLAttributes, forwardRef } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'whatsapp';
  size?: 'sm' | 'md' | 'lg';
  href?: string;
  isExternal?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', href, isExternal, children, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center font-display font-bold uppercase tracking-wider rounded-sm transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-hazard disabled:opacity-50 disabled:pointer-events-none active:translate-x-[2px] active:translate-y-[2px] active:shadow-none select-none';

    const variants = {
      primary:
        'bg-brand hover:bg-brand-600 text-white border-2 border-brand-800 shadow-[3px_3px_0_0_#00524D] hover:shadow-[5px_5px_0_0_#00524D] hover:-translate-x-px hover:-translate-y-px',
      secondary:
        'bg-accent text-white hover:bg-accent-light border-2 border-accent-dark shadow-[3px_3px_0_0_#008C84]',
      outline:
        'border-2 border-accent hover:border-brand text-accent hover:text-brand hover:bg-brand-50 bg-white',
      ghost:
        'text-accent hover:text-brand hover:bg-steel-100',
      whatsapp:
        'bg-[#1FA855] hover:bg-[#188C46] text-white border-2 border-[#146B37]',
    };

    const sizes = {
      sm: 'text-sm px-3.5 py-1.5 gap-1.5',
      md: 'text-base px-5 py-2.5 gap-2',
      lg: 'text-lg px-7 py-3.5 gap-2.5',
    };

    const combinedClassName = cn(baseStyles, variants[variant], sizes[size], className);

    if (href) {
      if (isExternal || href.startsWith('http') || href.startsWith('tel:') || href.startsWith('https://wa.me')) {
        return (
          <a
            href={href}
            target={href.startsWith('http') ? '_blank' : undefined}
            rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
            className={combinedClassName}
          >
            {children}
          </a>
        );
      }
      return (
        <Link href={href} className={combinedClassName}>
          {children}
        </Link>
      );
    }

    return (
      <button ref={ref} className={combinedClassName} {...props}>
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
