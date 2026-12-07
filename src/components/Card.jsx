import "./Card.css";

export default function Card({
  children,
  className = "",
  onClick,
  as: Component = "div",
  ...rest
}) {
  return (
    <Component
      className={`rspr-card ${className}`.trim()}
      onClick={onClick}
      {...rest}
    >
      {children}
    </Component>
  );
}
