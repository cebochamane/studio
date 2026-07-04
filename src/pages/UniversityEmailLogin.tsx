import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import { Logo } from '@/components/ui/Logo';

const KNOWN_UNIVERSITIES: Record<string, { name: string; shortName: string }> = {
  'myuct.ac.za': { name: 'University of Cape Town', shortName: 'UCT' },
  'uct.ac.za': { name: 'University of Cape Town', shortName: 'UCT' },
  'students.wits.ac.za': { name: 'University of the Witwatersrand', shortName: 'Wits' },
  'wits.ac.za': { name: 'University of the Witwatersrand', shortName: 'Wits' },
  'sun.ac.za': { name: 'Stellenbosch University', shortName: 'Stellenbosch' },
  'stud.sun.ac.za': { name: 'Stellenbosch University', shortName: 'Stellenbosch' },
  'tuks.co.za': { name: 'University of Pretoria', shortName: 'UP' },
  'up.ac.za': { name: 'University of Pretoria', shortName: 'UP' },
  'stu.ukzn.ac.za': { name: 'University of KwaZulu-Natal', shortName: 'UKZN' },
  'ukzn.ac.za': { name: 'University of KwaZulu-Natal', shortName: 'UKZN' },
  'mandela.ac.za': { name: 'Nelson Mandela University', shortName: 'NMU' },
  'student.uj.ac.za': { name: 'University of Johannesburg', shortName: 'UJ' },
  'uj.ac.za': { name: 'University of Johannesburg', shortName: 'UJ' },
  'ru.ac.za': { name: 'Rhodes University', shortName: 'Rhodes' },
  'nwu.ac.za': { name: 'North-West University', shortName: 'NWU' },
  'unizulu.ac.za': { name: 'University of Zululand', shortName: 'UniZulu' },
  'univen.ac.za': { name: 'University of Venda', shortName: 'UNIVEN' },
  'dut.ac.za': { name: 'Durban University of Technology', shortName: 'DUT' },
  'cput.ac.za': { name: 'Cape Peninsula University of Technology', shortName: 'CPUT' },
  'tut.ac.za': { name: 'Tshwane University of Technology', shortName: 'TUT' },
  'wsu.ac.za': { name: 'Walter Sisulu University', shortName: 'WSU' },
  'ufh.ac.za': { name: 'University of Fort Hare', shortName: 'UFH' },
  'ul.ac.za': { name: 'University of Limpopo', shortName: 'UL' },
  'uwc.ac.za': { name: 'University of the Western Cape', shortName: 'UWC' },
  'unisa.ac.za': { name: 'University of South Africa', shortName: 'UNISA' },
  'smu.ac.za': { name: 'Sefako Makgatho Health Sciences University', shortName: 'SMU' },
  'cut.ac.za': { name: 'Central University of Technology', shortName: 'CUT' },
  'mut.ac.za': { name: 'Mangosuthu University of Technology', shortName: 'MUT' },
  'vut.ac.za': { name: 'Vaal University of Technology', shortName: 'VUT' },
};

const UniversityEmailLogin = () => {
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [step, setStep] = useState<'email' | 'university'>('email');
  const [selectedUni, setSelectedUni] = useState<{ domain: string; name: string; shortName: string } | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const { loginWithUniversityEmail } = useAuth();
  const navigate = useNavigate();

  const detectUniversity = (emailAddress: string) => {
    const domain = emailAddress.split('@')[1] ?? '';
    if (!domain) return null;
    const known = KNOWN_UNIVERSITIES[domain];
    if (known) return { domain, ...known };
    if (domain.endsWith('.ac.za') || domain.endsWith('.co.za')) {
      const shortName = domain.replace(/\.(ac|co)\.za$/, '').toUpperCase();
      return { domain, name: 'South African University', shortName };
    }
    return null;
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    const uni = detectUniversity(email);
    if (uni) {
      setSelectedUni(uni);
      setStep('university');
    } else {
      setError('Please use your South African university email address (.ac.za).');
    }
  };

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!firstName.trim() || !lastName.trim()) {
      setError('Please enter your first name and last name.');
      return;
    }
    try {
      await loginWithUniversityEmail(email, selectedUni!.domain, firstName.trim(), lastName.trim());
      setVerificationSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification email.');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <div className="flex justify-center mb-8">
          <Link to="/"><Logo size="md" className="h-8" /></Link>
        </div>

        {verificationSent ? (
          <div className="space-y-4 text-center">
            <div className="text-5xl">
              <svg className="w-12 h-12 mx-auto" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M4 10v6a8 8 0 0 0 8 8 8 8 0 0 0 8-8v-6" />
              </svg>
            </div>
            <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
              Verify your email
            </h1>
            <p className="text-muted-foreground" style={{ fontSize: '14px' }}>
              We've sent a 6-digit code to <strong>{email}</strong>. Enter it below to verify your university email and get started.
            </p>
            <div className="mt-6">
              <Link to={`/verify-email?email=${encodeURIComponent(email)}&type=university`} className="text-primary hover:underline" style={{ fontSize: '14px' }}>
                Enter verification code
              </Link>
            </div>
          </div>
        ) : step === 'email' ? (
          <>
            <h1 className="text-foreground text-center mb-2" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
              Sign in with University Email
            </h1>
            <p className="text-muted-foreground text-center mb-6" style={{ fontSize: '14px' }}>
              Enter your student email to get started
            </p>

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div>
                <input
                  type="email"
                  placeholder="student@university.ac.za"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                  required
                />
                    <p className="text-muted-foreground mt-2" style={{ fontSize: '12px' }}>
                      <svg className="inline w-4 h-4 mr-1 align-text-bottom" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L2 7l10 5 10-5-10-5z"/></svg> We support student emails from major South African universities
                    </p>
              </div>
              {error && <p className="text-destructive" style={{ fontSize: '14px' }}>{error}</p>}
              <button type="submit" className="w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity" style={{ fontWeight: 500 }}>
                Continue
              </button>
            </form>

            <div className="flex items-center gap-3 my-6">
              <div className="flex-1 h-px bg-border" />
              <span className="text-muted-foreground" style={{ fontSize: '13px' }}>or</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="space-y-2">
              <Link to="/login" className="w-full border border-border rounded-full py-3 text-foreground hover:bg-secondary transition-colors flex items-center justify-center" style={{ fontSize: '14px', fontWeight: 500 }}>
                Sign in with password
              </Link>
              <Link to="/signup" className="w-full border border-border rounded-full py-3 text-foreground hover:bg-secondary transition-colors flex items-center justify-center" style={{ fontSize: '14px', fontWeight: 500 }}>
                Create new account
              </Link>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-foreground text-center mb-2" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
              Almost there
            </h1>
            <p className="text-muted-foreground text-center mb-6" style={{ fontSize: '14px' }}>
              Signing in with <strong>{selectedUni?.shortName}</strong> email
            </p>

            <form onSubmit={handleVerificationSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">First name</label>
                  <input
                    type="text"
                    placeholder="Thabo"
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                    required
                    autoFocus
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Last name</label>
                  <input
                    type="text"
                    placeholder="Nkosi"
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                    required
                  />
                </div>
              </div>

              <div className="bg-secondary rounded-lg px-4 py-3 border border-border text-sm text-muted-foreground">
                {email}
              </div>

              {error && <p className="text-destructive" style={{ fontSize: '14px' }}>{error}</p>}

              <button
                type="submit"
                className="w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity"
                style={{ fontWeight: 500 }}
              >
                Send verification code
              </button>
              <button
                type="button"
                onClick={() => { setStep('email'); setError(''); }}
                className="w-full border border-border rounded-full py-3 text-foreground hover:bg-secondary transition-colors"
                style={{ fontWeight: 500 }}
              >
                Change email
              </button>
            </form>

            <p className="text-center text-muted-foreground mt-6" style={{ fontSize: '13px' }}>
              <Link to="/login" className="text-foreground hover:underline">Back to login</Link>
            </p>
          </>
        )}
      </motion.div>
    </div>
  );
};

export default UniversityEmailLogin;
