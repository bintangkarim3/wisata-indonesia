import '../../domain/models/cart_item.dart';
import '../../domain/models/destination_search.dart';
import '../../domain/models/nearby_destination.dart';
import '../../domain/models/proximity.dart';
import 'trip_api.dart';

/// Data tiruan untuk pengembangan layar dan demo tanpa server.
class MockTripApi implements TripApi {
  @override
  Future<List<NearbyDestination>> nearbyDestinations(
    double lat,
    double lng, {
    int radiusM = 5000,
    int limit = 20,
  }) async =>
      const [
        NearbyDestination(
            id: 'dest-1', name: 'Jalan Malioboro', slug: 'jalan-malioboro',
            address: 'Yogyakarta', ratingAvg: 4.6,
            latitude: -7.7928, longitude: 110.3658, distanceM: 499),
        NearbyDestination(
            id: 'dest-2', name: 'Tugu Yogyakarta', slug: 'tugu-yogyakarta',
            address: 'Yogyakarta', ratingAvg: 4.5,
            latitude: -7.7828, longitude: 110.3671, distanceM: 798),
      ];

  @override
  Future<SearchPage> searchDestinations(
    String query, {
    int page = 1,
    int limit = 20,
    bool onlyWithPackages = false,
  }) async {
    const all = [
      SearchDestination(
        id: 'dest-1',
        name: 'Tugu Yogyakarta',
        slug: 'tugu-yogyakarta',
        ratingAvg: 4.5,
        reviewCount: 1200,
        latitude: -7.78278,
        longitude: 110.36708,
        rekomendasi: Recommendation(
            skor: 1, tingkat: 'PRIORITAS', modelVersion: 'mock', bagianData: 'uji'),
        jumlahPaket: 1,
        ticketPrice: 25000, // contoh yang punya harga tiket
        paket: [
          PackageSummary(
            packageId: 'pkg-1',
            title: '[DEMO] Jogja City Tour 1 Hari',
            packageType: 'open_trip',
            durationDays: 1,
            minPax: 2,
            maxPax: 10,
            basePrice: 420000,
            partnerName: 'Mitra Demo',
          ),
        ],
      ),
      SearchDestination(
        id: 'dest-2',
        name: 'Jalan Malioboro',
        slug: 'jalan-malioboro',
        ratingAvg: 4.6,
        reviewCount: 3000,
        latitude: -7.7928,
        longitude: 110.3658,
        rekomendasi: Recommendation(skor: 0.667, tingkat: 'PRIORITAS'),
        jumlahPaket: 0,
        paket: [],
      ),
    ];
    final filtered = onlyWithPackages
        ? all.where((d) => d.jumlahPaket > 0).toList()
        : all;
    return SearchPage(data: filtered, page: page, limit: limit, total: filtered.length);
  }

  @override
  Future<ProximityResult> proximity(
    String destinationIdOrSlug, {
    int radiusM = 5000,
    int limit = 10,
    String type = 'all',
    String? accommodationType,
    String? vehicleType,
  }) async =>
      const ProximityResult(
        destination: ProximityDestination(
          id: 'dest-1',
          name: 'Tugu Yogyakarta',
          slug: 'tugu-yogyakarta',
          latitude: -7.78278,
          longitude: 110.36708,
        ),
        accommodations: [
          Accommodation(
            id: 'stay-1',
            name: '[DEMO] Hotel Tugu Plaza',
            accommodationType: 'Hotel',
            address: 'Jl. Margo Utomo, Yogyakarta',
            latitude: -7.7835,
            longitude: 110.3675,
            distanceM: 92.5,
            minPrice: null,
            roomsAvailable: 0,
            roomTypes: 1,
            available: false,
          ),
          Accommodation(
            id: 'stay-2',
            name: '[DEMO] Homestay Malioboro',
            accommodationType: 'Homestay',
            address: 'Jl. Pasar Kembang, Yogyakarta',
            latitude: -7.7915,
            longitude: 110.3668,
            distanceM: 970.1,
            minPrice: 250000,
            roomsAvailable: 4,
            roomTypes: 2,
            available: true,
          ),
        ],
        transports: [
          TransportService(
            id: 'tr-1',
            serviceName: '[DEMO] Rental Mobil Tugu',
            vehicleType: 'Mobil',
            rentalScheme: 'with_driver',
            capacity: 6,
            basePrice: 600000,
            priceUnit: 'per_day',
            address: 'Jl. Pangeran Mangkubumi, Yogyakarta',
            latitude: -7.784,
            longitude: 110.369,
            distanceM: 251.3,
          ),
          TransportService(
            id: 'tr-2',
            serviceName: '[DEMO] Rental Motor Malioboro',
            vehicleType: 'Motor',
            rentalScheme: 'without_driver',
            capacity: 2,
            basePrice: 75000,
            priceUnit: 'per_day',
            address: 'Jl. Malioboro, Yogyakarta',
            latitude: -7.79,
            longitude: 110.366,
            distanceM: 811.6,
          ),
        ],
      );

  @override
  Future<String> createBooking(List<CartItem> items) async => 'NGO-MOCK-0001';
}