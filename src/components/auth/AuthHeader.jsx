const AuthHeader = ({ title = "Welcome", subtitle }) => {
  return (
    <div className="text-center mb-6">
      <img
        src="https://www.modula.in/images/modula_jsw.svg"
        alt="Modula by JSW"
        width={160}
        height={40}
        className="h-10 w-auto mx-auto mb-3"
      />
      <h1 className="text-2xl font-bold font-heading text-foreground mb-1">
        {title}
      </h1>
      {subtitle && <p className="text-base text-muted-foreground">{subtitle}</p>}
    </div>
  );
};

export default AuthHeader;
