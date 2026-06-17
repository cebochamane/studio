import { Logo } from '@/components/ui/Logo';

const LoadingSplash = () => {
  return (
    <div className="fixed inset-0 z-50 bg-white flex items-center justify-center">
      <Logo size="lg" alt="Uhambo" className="h-16" />
    </div>
  );
};

export default LoadingSplash;
