'use client';

import { useLocale } from 'next-intl';
import { useRouter, usePathname } from '../navigation';
import { ChangeEvent, useTransition } from 'react';

export default function LanguageSwitcher() {
    const [isPending, startTransition] = useTransition();
    const router = useRouter();
    const pathname = usePathname();
    const locale = useLocale();

    function onSelectChange(event: ChangeEvent<HTMLSelectElement>) {
        const nextLocale = event.target.value;
        startTransition(() => {
            router.replace(pathname, { locale: nextLocale });
        });
    }

    return (
        <select
            className="bg-transparent text-sm text-gray-600 font-medium cursor-pointer outline-none hover:text-gray-900 border border-gray-200 rounded px-2 py-1"
            defaultValue={locale}
            disabled={isPending}
            onChange={onSelectChange}
        >
            <option value="en">English</option>
            <option value="zh">中文</option>
        </select>
    );
}
