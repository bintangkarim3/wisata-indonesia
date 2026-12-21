import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Token warna tema terang untuk NusantaraGo.
@immutable
class NusantaraColors extends ThemeExtension<NusantaraColors> {
  const NusantaraColors({
    required this.bg,
    required this.surface,
    required this.surfaceAlt,
    required this.border,
    required this.ink,
    required this.muted,
    required this.accent,
    required this.navy,
    required this.accentBg,
    required this.accentBorder,
    required this.selectedBg,
    required this.selectedBorder,
    required this.savings,
    required this.savingsBg,
    required this.gold,
    required this.amber,
    required this.amberBg,
    required this.c1,
    required this.c2,
    required this.c3,
    required this.c4,
    required this.c5,
  });

  final Color bg;
  final Color surface;
  final Color surfaceAlt;
  final Color border;
  final Color ink;
  final Color muted;
  final Color accent;
  final Color navy;
  final Color accentBg;
  final Color accentBorder;
  final Color selectedBg;
  final Color selectedBorder;
  final Color savings;
  final Color savingsBg;
  final Color gold;
  final Color amber;
  final Color amberBg;
  final Color c1;
  final Color c2;
  final Color c3;
  final Color c4;
  final Color c5;

  static const light = NusantaraColors(
    bg: Color(0xFFF5F6F2),
    surface: Color(0xFFFFFFFF),
    surfaceAlt: Color(0xFFEBF1ED),
    border: Color(0xFFD4DDD6),
    ink: Color(0xFF111C18),
    muted: Color(0xFF4B5D56),
    accent: Color(0xFF12352B),
    navy: Color(0xFF0B241D),
    accentBg: Color(0xFFE3F4F3),
    accentBorder: Color(0xFF9AC5BC),
    selectedBg: Color(0xFFEBF1ED),
    selectedBorder: Color(0xFF12352B),
    savings: Color(0xFF147A4C),
    savingsBg: Color(0xFFE5F5EC),
    gold: Color(0xFFE59412),
    amber: Color(0xFF6F4102),
    amberBg: Color(0xFFFEF4DE),
    c1: Color(0xFF12352B),
    c2: Color(0xFF147A4C),
    c3: Color(0xFFE59412),
    c4: Color(0xFF4338CA),
    c5: Color(0xFF0F6E6E),
  );

  List<Color> get criteriaPalette => [c1, c2, c3, c4, c5];

  static NusantaraColors of(BuildContext context) {
    return Theme.of(context).extension<NusantaraColors>() ?? light;
  }

  @override
  NusantaraColors copyWith({
    Color? bg,
    Color? surface,
    Color? surfaceAlt,
    Color? border,
    Color? ink,
    Color? muted,
    Color? accent,
    Color? navy,
    Color? accentBg,
    Color? accentBorder,
    Color? selectedBg,
    Color? selectedBorder,
    Color? savings,
    Color? savingsBg,
    Color? gold,
    Color? amber,
    Color? amberBg,
    Color? c1,
    Color? c2,
    Color? c3,
    Color? c4,
    Color? c5,
  }) {
    return NusantaraColors(
      bg: bg ?? this.bg,
      surface: surface ?? this.surface,
      surfaceAlt: surfaceAlt ?? this.surfaceAlt,
      border: border ?? this.border,
      ink: ink ?? this.ink,
      muted: muted ?? this.muted,
      accent: accent ?? this.accent,
      navy: navy ?? this.navy,
      accentBg: accentBg ?? this.accentBg,
      accentBorder: accentBorder ?? this.accentBorder,
      selectedBg: selectedBg ?? this.selectedBg,
      selectedBorder: selectedBorder ?? this.selectedBorder,
      savings: savings ?? this.savings,
      savingsBg: savingsBg ?? this.savingsBg,
      gold: gold ?? this.gold,
      amber: amber ?? this.amber,
      amberBg: amberBg ?? this.amberBg,
      c1: c1 ?? this.c1,
      c2: c2 ?? this.c2,
      c3: c3 ?? this.c3,
      c4: c4 ?? this.c4,
      c5: c5 ?? this.c5,
    );
  }

  @override
  NusantaraColors lerp(ThemeExtension<NusantaraColors>? other, double t) {
    if (other is! NusantaraColors) return this;
    return NusantaraColors(
      bg: Color.lerp(bg, other.bg, t)!,
      surface: Color.lerp(surface, other.surface, t)!,
      surfaceAlt: Color.lerp(surfaceAlt, other.surfaceAlt, t)!,
      border: Color.lerp(border, other.border, t)!,
      ink: Color.lerp(ink, other.ink, t)!,
      muted: Color.lerp(muted, other.muted, t)!,
      accent: Color.lerp(accent, other.accent, t)!,
      navy: Color.lerp(navy, other.navy, t)!,
      accentBg: Color.lerp(accentBg, other.accentBg, t)!,
      accentBorder: Color.lerp(accentBorder, other.accentBorder, t)!,
      selectedBg: Color.lerp(selectedBg, other.selectedBg, t)!,
      selectedBorder: Color.lerp(selectedBorder, other.selectedBorder, t)!,
      savings: Color.lerp(savings, other.savings, t)!,
      savingsBg: Color.lerp(savingsBg, other.savingsBg, t)!,
      gold: Color.lerp(gold, other.gold, t)!,
      amber: Color.lerp(amber, other.amber, t)!,
      amberBg: Color.lerp(amberBg, other.amberBg, t)!,
      c1: Color.lerp(c1, other.c1, t)!,
      c2: Color.lerp(c2, other.c2, t)!,
      c3: Color.lerp(c3, other.c3, t)!,
      c4: Color.lerp(c4, other.c4, t)!,
      c5: Color.lerp(c5, other.c5, t)!,
    );
  }
}

class AppTheme {
  static const Color bg = Color(0xFFF5F6F2);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color surfaceAlt = Color(0xFFEBF1ED);
  static const Color border = Color(0xFFD4DDD6);
  static const Color ink = Color(0xFF111C18);
  static const Color muted = Color(0xFF4B5D56);
  static const Color accent = Color(0xFF12352B);
  static const Color accentBg = Color(0xFFE3F4F3);
  static const Color accentBorder = Color(0xFF9AC5BC);
  static const Color selectedBg = Color(0xFFEBF1ED);
  static const Color selectedBorder = Color(0xFF12352B);
  static const Color savings = Color(0xFF147A4C);

  static ThemeData light() => _buildTheme(NusantaraColors.light);

  static ThemeData _buildTheme(NusantaraColors palette) {
    final scheme = ColorScheme(
      brightness: Brightness.light,
      primary: palette.accent,
      onPrimary: Colors.white,
      secondary: palette.gold,
      onSecondary: palette.ink,
      secondaryContainer: palette.amberBg,
      onSecondaryContainer: palette.ink,
      surface: palette.surface,
      onSurface: palette.ink,
      surfaceContainerHighest: palette.surfaceAlt,
      onSurfaceVariant: palette.muted,
      outline: palette.border,
      error: const Color(0xFFC42B2B),
      onError: Colors.white,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: scheme,
      scaffoldBackgroundColor: palette.bg,
      extensions: [palette],
      textTheme: TextTheme(
        titleLarge: TextStyle(
          fontWeight: FontWeight.w800,
          letterSpacing: -0.3,
          color: palette.ink,
        ),
        titleMedium: TextStyle(
          fontWeight: FontWeight.w700,
          letterSpacing: -0.15,
          color: palette.ink,
        ),
        bodyMedium: TextStyle(color: palette.ink),
        bodySmall: TextStyle(color: palette.muted),
        labelLarge: TextStyle(fontWeight: FontWeight.w700, color: palette.ink),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: palette.accent,
        foregroundColor: Colors.white,
        surfaceTintColor: Colors.transparent,
        systemOverlayStyle: SystemUiOverlayStyle.light,
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
      cardTheme: CardThemeData(
        color: palette.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: palette.border),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: palette.surface,
        indicatorColor: palette.amberBg,
        surfaceTintColor: Colors.transparent,
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(
            color: selected ? palette.accent : palette.muted,
          );
        }),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 12,
            fontWeight: selected ? FontWeight.w800 : FontWeight.w500,
            color: selected ? palette.accent : palette.muted,
          );
        }),
      ),
      navigationRailTheme: NavigationRailThemeData(
        backgroundColor: palette.surface,
        indicatorColor: palette.amberBg,
        selectedIconTheme: IconThemeData(color: palette.accent),
        unselectedIconTheme: IconThemeData(color: palette.muted),
        selectedLabelTextStyle: TextStyle(
          fontWeight: FontWeight.w800,
          color: palette.accent,
        ),
        unselectedLabelTextStyle: TextStyle(
          fontWeight: FontWeight.w500,
          color: palette.muted,
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: palette.surface,
        selectedColor: palette.accent,
        side: BorderSide(color: palette.border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: palette.surface,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
      ),
      sliderTheme: SliderThemeData(
        activeTrackColor: palette.accent,
        thumbColor: palette.accent,
        inactiveTrackColor: palette.surfaceAlt,
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: palette.navy,
        contentTextStyle: const TextStyle(color: Colors.white),
        actionTextColor: palette.gold,
      ),
      dividerColor: palette.border,
    );
  }
}

String formatRupiah(int amount) {
  final negative = amount < 0;
  final s = amount.abs().toString();
  final buf = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    final revIdx = s.length - i;
    buf.write(s[i]);
    if (revIdx > 1 && revIdx % 3 == 1) buf.write('.');
  }
  return '${negative ? '-' : ''}Rp ${buf.toString()}';
}

String formatDateId(String isoDate) {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  final parts = isoDate.split('-');
  if (parts.length != 3) return isoDate;
  final y = parts[0];
  final mIdx = (int.tryParse(parts[1]) ?? 1).clamp(1, 12) - 1;
  final d = int.tryParse(parts[2]) ?? 1;
  return '$d ${months[mIdx]} $y';
}

String formatDateShort(String isoDate) {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  final parts = isoDate.split('-');
  if (parts.length != 3) return isoDate;
  final mIdx = (int.tryParse(parts[1]) ?? 1).clamp(1, 12) - 1;
  final d = int.tryParse(parts[2]) ?? 1;
  return '$d ${months[mIdx]}';
}

String formatCompactSurcharge(int amount) {
  if (amount <= 0) return 'Termasuk';
  if (amount >= 1000) {
    return '+Rp ${(amount / 1000).round()}rb';
  }
  return '+${formatRupiah(amount)}';
}
