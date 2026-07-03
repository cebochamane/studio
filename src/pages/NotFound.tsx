import { Link } from 'react-router-dom';

const NotFound = () => {
  return (
    <div className="relative w-full h-screen bg-white overflow-hidden flex items-center justify-center">

      {/* 404 — top, bleeds off all edges */}
      <div
        aria-hidden="true"
        className="absolute select-none pointer-events-none"
        style={{
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -84%)',
          fontSize: 'clamp(180px, 38vw, 520px)',
          lineHeight: 1,
          fontFamily: '"Playfair Display", "Georgia", serif',
          fontWeight: 900,
          color: '#000',
          whiteSpace: 'nowrap',
          letterSpacing: '-0.02em',
        }}
      >
        404
      </div>

      {/* UHAMBO — bottom, bleeds off all edges */}
      <div
        aria-hidden="true"
        className="absolute select-none pointer-events-none"
        style={{
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, 26%)',
          fontSize: 'clamp(90px, 22vw, 320px)',
          lineHeight: 1,
          fontFamily: '"Playfair Display", "Georgia", serif',
          fontWeight: 900,
          color: '#000',
          whiteSpace: 'nowrap',
          letterSpacing: '0.04em',
        }}
      >
        UHAMBO
      </div>

      {/* Centre copy */}
      <div className="relative z-10 text-center">
        <p
          style={{
            fontFamily: '"Inter", "Helvetica Neue", sans-serif',
            fontWeight: 700,
            fontSize: 'clamp(11px, 1.2vw, 15px)',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: '#000',
            marginBottom: '0.75rem',
          }}
        >
          Page not found
        </p>
        <Link
          to="/"
          style={{
            fontFamily: '"Inter", "Helvetica Neue", sans-serif',
            fontWeight: 400,
            fontSize: 'clamp(10px, 1vw, 13px)',
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: '#b45309',
            textDecoration: 'none',
          }}
        >
          Return to the homepage
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
