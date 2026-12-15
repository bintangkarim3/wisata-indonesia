import 'json_helpers.dart';

class PackageSummary {
  final String packageId;
  final String title;
  final String packageType;
  final int durationDays;
  final int minPax;
  final int maxPax;
  final int basePrice;
  final String? partnerName;

  const PackageSummary({
    required this.packageId,
    required this.title,
    required this.packageType,
    required this.durationDays,
    required this.minPax,
    required this.maxPax,
    required this.basePrice,
    this.partnerName,
  });

  factory PackageSummary.fromJson(Map<String, dynamic> j) => PackageSummary(
        packageId: j['package_id'].toString(),
        title: j['title'] as String,
        packageType: j['package_type'] as String,
        durationDays: asInt(j['duration_days']),
        minPax: asInt(j['min_pax']),
        maxPax: asInt(j['max_pax']),
        basePrice: asInt(j['base_price']),
        partnerName: j['partner_name'] as String?,
      );
}

class Recommendation {
  final double? skor;
  final String tingkat; // PRIORITAS, TIDAK_DITONJOLKAN, BELUM_DINILAI
  final String? modelVersion;
  final String? bagianData; // latih atau uji

  const Recommendation({
    this.skor,
    required this.tingkat,
    this.modelVersion,
    this.bagianData,
  });

  factory Recommendation.fromJson(Map<String, dynamic> j) => Recommendation(
        skor: j['skor'] == null ? null : asDouble(j['skor']),
        tingkat: (j['tingkat'] as String?) ?? 'BELUM_DINILAI',
        modelVersion: j['model_version'] as String?,
        bagianData: j['bagian_data'] as String?,
      );
}

class SearchDestination {
  final String id;
  final String name;
  final String slug;
  final double? ratingAvg;
  final int reviewCount;
  final double latitude;
  final double longitude;
  final Recommendation? rekomendasi;
  final int jumlahPaket;
  final List<PackageSummary> paket;

  /// Harga tiket masuk per orang. `null` = belum tersedia (server #16 belum
  /// mengirimnya; nanti diisi dari data tiket Squad 2). Nama field JSON
  /// `ticket_price` masih usulan, konfirmasi dulu dengan Squad 2.
  final int? ticketPrice;

  const SearchDestination({
    required this.id,
    required this.name,
    required this.slug,
    this.ratingAvg,
    required this.reviewCount,
    required this.latitude,
    required this.longitude,
    this.rekomendasi,
    required this.jumlahPaket,
    required this.paket,
    this.ticketPrice,
  });

  factory SearchDestination.fromJson(Map<String, dynamic> j) =>
      SearchDestination(
        id: j['id'].toString(),
        name: j['name'] as String,
        slug: j['slug'] as String,
        ratingAvg: j['rating_avg'] == null ? null : asDouble(j['rating_avg']),
        reviewCount: j['review_count'] == null ? 0 : asInt(j['review_count']),
        latitude: asDouble(j['latitude']),
        longitude: asDouble(j['longitude']),
        rekomendasi: j['rekomendasi'] == null
            ? null
            : Recommendation.fromJson(j['rekomendasi'] as Map<String, dynamic>),
        jumlahPaket: j['jumlah_paket'] == null ? 0 : asInt(j['jumlah_paket']),
        paket: ((j['paket'] as List?) ?? const [])
            .map((e) => PackageSummary.fromJson(e as Map<String, dynamic>))
            .toList(),
        ticketPrice:
            j['ticket_price'] == null ? null : asInt(j['ticket_price']),
      );
}

class SearchPage {
  final List<SearchDestination> data;
  final int page;
  final int limit;
  final int total;

  const SearchPage({
    required this.data,
    required this.page,
    required this.limit,
    required this.total,
  });

  factory SearchPage.fromJson(Map<String, dynamic> body) {
    final meta = (body['meta'] as Map<String, dynamic>?) ?? const {};
    final data = ((body['data'] as List?) ?? const [])
        .map((e) => SearchDestination.fromJson(e as Map<String, dynamic>))
        .toList();
    return SearchPage(
      data: data,
      page: meta['page'] == null ? 1 : asInt(meta['page']),
      limit: meta['limit'] == null ? data.length : asInt(meta['limit']),
      total: meta['total'] == null ? data.length : asInt(meta['total']),
    );
  }
}