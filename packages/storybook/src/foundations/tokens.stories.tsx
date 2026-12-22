import type { Meta, StoryObj } from "@storybook/react-vite";

const PAIRS = [
  ["background", "foreground"], ["card", "card-foreground"], ["muted", "muted-foreground"],
  ["primary", "primary-foreground"], ["secondary", "secondary-foreground"], ["accent", "accent-foreground"],
  ["success", "success-foreground"], ["warning", "warning-foreground"], ["info", "info-foreground"],
  ["destructive", "destructive-foreground"],
];
const TYPE = ["h1", "h2", "h3", "h4", "lede", "base", "sm", "xs"];
const RADII = ["radius-sm", "radius-md", "radius-lg", "radius-card", "radius-media", "radius-control"];

function Colours() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {PAIRS.map(([bg, fg]) => (
        <li key={bg} className="rounded-xl border p-4 text-sm font-medium" style={{ background: `var(--color-${bg})`, color: `var(--color-${fg})` }}>
          {bg}
          <span className="mt-6 block text-xs">{fg}</span>
        </li>
      ))}
    </ul>
  );
}

const meta = { title: "Foundations/Tokens", component: Colours } satisfies Meta<typeof Colours>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Colour: Story = {};
export const DarkSection: Story = { render: () => <div className="inverse rounded-xl p-8"><p className="text-h3">Dark section</p><p className="mt-2 text-muted-foreground">Secondary text on ink</p></div> };
export const Typography: Story = {
  render: () => <div className="space-y-4">{TYPE.map((t) => <p key={t} style={{ fontSize: `var(--text-${t})`, lineHeight: `var(--text-${t}--line-height, 1.4)` }}>text-{t}: Мерч для команди</p>)}</div>,
};
export const Radius: Story = {
  render: () => <div className="flex flex-wrap gap-4">{RADII.map((r) => <div key={r} className="grid size-28 place-items-center border bg-card text-xs" style={{ borderRadius: `var(--${r})` }}>{r}</div>)}</div>,
};
