"""Generate original, deterministic SVG food illustrations for the dashboard."""
from pathlib import Path
import random, math

out = Path(__file__).resolve().parent.parent / 'public' / 'art'
out.mkdir(parents=True, exist_ok=True)
palettes = {
    'biryani': ('#eaa846', '#fff1b7', '#b84c20', '#6c973d', '#cc7426'),
    'south': ('#d88932', '#f8d78b', '#a94d20', '#60934e', '#cf6b21'),
    'north': ('#b94423', '#f3a743', '#83301b', '#78a653', '#f3c27a'),
    'chinese': ('#c8914d', '#f8dc89', '#a94b27', '#68a051', '#e9b256'),
    'healthy': ('#70984a', '#d7e68c', '#dc7041', '#497a44', '#d9b76c'),
    'dessert': ('#e3a04e', '#ffdda0', '#a94828', '#77924b', '#f1c272'),
    'street': ('#d28635', '#f2c56f', '#a94020', '#6b9846', '#edac44'),
    'seafood': ('#d26a32', '#f0b257', '#9a4426', '#6d9848', '#e29b49')
}
for style, colors in palettes.items():
    rng = random.Random(style)
    base, light, dark, green, mid = colors
    parts = ['''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 360">
    <defs>
      <radialGradient id="rim"><stop stop-color="#fff9df"/><stop offset=".74" stop-color="#f1dfb9"/><stop offset=".92" stop-color="#fff7dd"/><stop offset="1" stop-color="#c2a879"/></radialGradient>
      <linearGradient id="side" x2="0" y2="1"><stop stop-color="#e6cda4"/><stop offset=".55" stop-color="#b88c60"/><stop offset="1" stop-color="#896044"/></linearGradient>
      <filter id="shadow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="10"/></filter>
      <radialGradient id="food"><stop stop-color="''' + light + '''"/><stop offset="1" stop-color="''' + base + '''"/></radialGradient>
    </defs>
    <ellipse cx="266" cy="301" rx="178" ry="25" fill="#271b0c" opacity=".28" filter="url(#shadow)"/>
    <path d="M66 163 C77 258 145 306 260 311 C376 306 446 256 454 163Z" fill="url(#side)"/>
    <path d="M91 227 Q260 303 431 225" fill="none" stroke="#795038" stroke-width="2" opacity=".35"/>
    <ellipse cx="260" cy="164" rx="196" ry="111" fill="url(#rim)"/>
    <ellipse cx="260" cy="163" rx="177" ry="94" fill="#a88350"/>
    <ellipse cx="260" cy="161" rx="173" ry="90" fill="url(#food)"/>''']
    # Small grains and ingredients clipped mathematically to the bowl surface.
    for i in range(710 if style in ('biryani','chinese','south') else 410):
        a = rng.random()*math.tau
        rr = math.sqrt(rng.random())*.97
        x, y = 260+166*rr*math.cos(a), 160+86*rr*math.sin(a)
        col = rng.choice([base, light, light, mid, dark])
        rx, ry = rng.uniform(2.2,5.6), rng.uniform(.8,2.3)
        parts.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{col}" transform="rotate({rng.randrange(180)} {x:.1f} {y:.1f})" opacity=".9"/>')
    for i in range(27):
        a = rng.random()*math.tau
        rr = math.sqrt(rng.random())*.84
        x, y = 260+164*rr*math.cos(a), 157+82*rr*math.sin(a)
        rot = rng.randrange(180)
        col = rng.choice([dark, mid, base])
        parts.append(f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot})"><path d="M-9 -4 Q-5 -10 5 -7 L11 1 Q6 9 -5 7Z" fill="{dark}" opacity=".55" transform="translate(1 3)"/><path d="M-9 -4 Q-5 -10 5 -7 L11 1 Q6 9 -5 7Z" fill="{col}"/><path d="M-5 -4 L3 -5 L7 -1" stroke="{light}" stroke-width="1.5" fill="none" opacity=".6"/></g>')
    for i in range(24):
        a = rng.random()*math.tau
        rr = math.sqrt(rng.random())*.83
        x, y = 260+164*rr*math.cos(a), 157+82*rr*math.sin(a)
        rot = rng.randrange(360)
        parts.append(f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot})"><path d="M0 4 Q-14 -5 -5 -13 Q4 -12 3 1 Q12 -12 15 -5 Q13 4 0 4Z" fill="{green}"/><path d="M-4 -9 L1 4 L11 -4" stroke="#b4ca71" stroke-width=".9" fill="none"/></g>')
    for x,y,rot in [(366,127,-25),(151,177,30)]:
        parts.append(f'<g transform="translate({x} {y}) rotate({rot})"><path d="M-18 0 A18 18 0 0 1 18 0Z" fill="#6d923d"/><path d="M-15 -1 A15 15 0 0 1 15 -1Z" fill="#d8e17c"/><path d="M0 -1 L-9 -11 M0 -1 L0 -15 M0 -1 L9 -11" stroke="#f5edaa" stroke-width="1.5"/></g>')
    if style == 'south':
        parts.append('''<defs>
          <linearGradient id="dosa" x2=".2" y2="1"><stop stop-color="#f9ce69"/><stop offset=".38" stop-color="#e8a53c"/><stop offset=".8" stop-color="#b96821"/><stop offset="1" stop-color="#8d4719"/></linearGradient>
        </defs>
        <ellipse cx="260" cy="161" rx="173" ry="89" fill="#e7d8af"/>
        <g transform="translate(250 151) rotate(-13)">
          <path d="M-126 -30 Q-137 -9 -124 31 L103 35 Q130 13 118 -25Z" fill="#8e5429" opacity=".35" transform="translate(2 8)"/>
          <path d="M-126 -30 Q-137 -9 -124 31 L103 35 Q130 13 118 -25Z" fill="url(#dosa)" stroke="#ac6826" stroke-width="1.5"/>
          <ellipse cx="109" cy="5" rx="13" ry="30" fill="#a35a22"/>
          <ellipse cx="109" cy="5" rx="8" ry="22" fill="#edb94e"/>
        </g>
        <g transform="translate(130 126)"><ellipse cy="5" rx="27" ry="19" fill="#aa916c"/><ellipse rx="27" ry="18" fill="#fff1d2"/><ellipse rx="22" ry="13" fill="#f7e7be"/></g>
        <g transform="translate(373 199)"><ellipse cy="5" rx="27" ry="19" fill="#aa916c"/><ellipse rx="27" ry="18" fill="#fff1d2"/><ellipse rx="22" ry="13" fill="#b75826"/></g>''')
        for i in range(100):
            x,y = rng.uniform(-112,97),rng.uniform(-23,25)
            parts.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rng.uniform(.8,2.8):.1f}" ry="1" transform="translate(250 151) rotate(-13)" fill="#9d501c" opacity=".55"/>')
    if style == 'dessert':
        parts.append('<ellipse cx="260" cy="161" rx="173" ry="89" fill="#f5db9e"/>')
        for x,y,angle in [(181,144,-20),(265,130,12),(337,165,-14),(226,193,14),(297,199,-8)]:
            parts.append(f'<g transform="translate({x} {y}) rotate({angle})"><ellipse cy="5" rx="39" ry="19" fill="#c5a16c"/><ellipse rx="39" ry="19" fill="#fff0c8"/><ellipse cy="-3" rx="31" ry="12" fill="#fff5d9"/></g>')
        for i in range(65):
            a, rr = rng.random()*math.tau, math.sqrt(rng.random())
            x,y = 260+150*rr*math.cos(a),160+73*rr*math.sin(a)
            parts.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="3.8" ry="1.2" fill="#729044" transform="rotate({rng.randrange(180)} {x:.1f} {y:.1f})"/>')
    if style == 'chinese':
        parts.append('<defs><clipPath id="noodles"><ellipse cx="260" cy="160" rx="168" ry="85"/></clipPath></defs><g clip-path="url(#noodles)">')
        for i in range(100):
            x,y = rng.uniform(90,395),rng.uniform(80,240)
            parts.append(f'<path d="M{x:.1f} {y:.1f} q20 -17 39 0 t35 0" fill="none" stroke="{rng.choice(["#eab765","#f8d58e","#bd8139"])}" stroke-width="3.5" stroke-linecap="round"/>')
        parts.append('</g>')
    parts.append('</svg>')
    (out / (style + '.svg')).write_text(''.join(parts), encoding='utf-8')
