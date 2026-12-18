import 'package:material_ui/material_ui.dart';

import 'ui/core/app_theme.dart';
import 'ui/features/custom_trip/view_models/custom_trip_view_model.dart';
import 'ui/features/custom_trip/views/main_shell_screen.dart';

void main() {
  runApp(const NusantaraCustomTripApp());
}

class NusantaraCustomTripApp extends StatefulWidget {
  const NusantaraCustomTripApp({super.key});

  @override
  State<NusantaraCustomTripApp> createState() => _NusantaraCustomTripAppState();
}

class _NusantaraCustomTripAppState extends State<NusantaraCustomTripApp> {
  late final CustomTripViewModel _viewModel;

  @override
  void initState() {
    super.initState();
    _viewModel = CustomTripViewModel();
  }

  @override
  void dispose() {
    _viewModel.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NusantaraGo Paket Kustom',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      themeMode: ThemeMode.light,
      home: MainShellScreen(viewModel: _viewModel),
    );
  }
}
