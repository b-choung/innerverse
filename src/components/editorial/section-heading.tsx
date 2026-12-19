type Props = { eyebrow: string; title: string; as?: "h1" | "h2" };

export function SectionHeading({ eyebrow, title, as: Tag = "h2" }: Props) {
  return (
    <div className="border-t border-border pt-4">
      <p className="text-caption tracking-widest text-muted-foreground uppercase">{eyebrow}</p>
      <Tag className="mt-2 text-section">{title}</Tag>
    </div>
  );
}
