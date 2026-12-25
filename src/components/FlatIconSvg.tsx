import { FlatIconDef } from '../data/icons';

interface FlatIconSvgProps {
  icon: FlatIconDef;
  sizePx?: number;
  strokeWidth?: number;
  color?: string;
  className?: string;
}

export function FlatIconSvg({
  icon,
  sizePx = 24,
  strokeWidth = 2,
  color = 'currentColor',
  className = '',
}: FlatIconSvgProps) {
  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {icon.strokes.map((d, i) => (
        <path key={`s-${i}`} d={d} />
      ))}
      {icon.fills?.map((d, i) => (
        <path key={`f-${i}`} d={d} fill={color} stroke="none" />
      ))}
      {icon.textLabel && (
        <text
          x={icon.textLabel.x}
          y={icon.textLabel.y}
          textAnchor="middle"
          dominantBaseline="central"
          fill={color}
          stroke="none"
          fontSize={icon.textLabel.fontSize}
          fontWeight="700"
          fontFamily='"Public Sans", system-ui, sans-serif'
        >
          {icon.textLabel.text}
        </text>
      )}
    </svg>
  );
}
