import "./madplan.css";

export default function MadplanLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="madplan-shell flex min-h-full flex-1 flex-col">{children}</div>
  );
}
