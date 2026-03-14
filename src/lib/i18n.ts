import { notFound } from 'next/navigation';
import { getRequestConfig } from 'next-intl/server';

// Can be imported from a shared config
const locales = ['en'];

export default getRequestConfig(async ({ locale }) => {
  const resolvedLocale = locale ?? 'en';

  // Validate that the incoming `locale` parameter is valid
  if (!locales.includes(resolvedLocale as any)) notFound();

  return {
    locale: resolvedLocale,
    messages: (await import(`../messages/${resolvedLocale}`)).default
  };
});
