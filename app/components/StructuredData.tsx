import { SITE_URL } from "@/app/lib/site";
import { BUSINESS } from "@/app/lib/business";
interface StructuredDataProps {
  type?: 'homepage' | 'contact' | 'gallery';
}

export default function StructuredData({ type = 'homepage' }: StructuredDataProps) {
  // Local Business Schema for the homestay
  const localBusinessSchema = {
    "@context": "https://schema.org",
    "@type": ["LodgingBusiness", "TouristAccommodation"],
    "name": "Tuah Suci Homestay",
    "description": "Homestay mewah di Kedah dengan 3 bilik tidur, kolam renang, dan pemandangan indah. Lokasi strategik di Pokok Sena dengan kemudahan moden.",
    "url": SITE_URL,
    "telephone": "+60175240056",
    "email": BUSINESS.supportEmail,
    "priceRange": "$$",
    "currenciesAccepted": "MYR",
    "paymentAccepted": ["Cash", "Bank Transfer"],
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "No 124, Kampung Teluk Jamat",
      "addressLocality": "Pokok Sena",
      "addressRegion": "Kedah",
      "postalCode": "06400",
      "addressCountry": "MY"
    },
    "geo": {
      "@type": "GeoCoordinates",
      "latitude": "6.1304302999999996",
      "longitude": "100.45532039999999"
    },
    "openingHours": "Mo-Su 00:00-24:00",
    "amenityFeature": [
      {
        "@type": "LocationFeatureSpecification",
        "name": "Swimming Pool",
        "value": true
      },
      {
        "@type": "LocationFeatureSpecification",
        "name": "Kitchen",
        "value": true
      },
      {
        "@type": "LocationFeatureSpecification",
        "name": "Air Conditioning",
        "value": true
      },
      {
        "@type": "LocationFeatureSpecification",
        "name": "Parking",
        "value": true
      },
      {
        "@type": "LocationFeatureSpecification",
        "name": "BBQ Area",
        "value": true
      }
    ],
    "numberOfRooms": "3",
    "petsAllowed": false,
    "smokingAllowed": false,
    "checkinTime": "15:00",
    "checkoutTime": "12:00",
    "image": [
      `${SITE_URL}/hero-image.jpg`,
      `${SITE_URL}/gallery/image1.jpg`,
      `${SITE_URL}/gallery/image2.jpg`,
      `${SITE_URL}/facilities/kolam.jpg`
    ],
    "sameAs": [
      "https://www.facebook.com/share/1Jd9jnZjX6/",
      "https://www.instagram.com/tuahsucihomestay",
      "https://www.tiktok.com/@tuahsucihomestay"
    ],
    "areaServed": {
      "@type": "GeoCircle",
      "geoMidpoint": {
        "@type": "GeoCoordinates",
        "latitude": "6.1304302999999996",
        "longitude": "100.45532039999999"
      },
      "geoRadius": "50000"
    }
  };

  // Organization Schema
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Tuah Suci Homestay",
    "url": SITE_URL,
    "logo": `${SITE_URL}/logo.png`,
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": "+60175240056",
      "contactType": "Customer Service",
      "availableLanguage": ["Malay", "English"]
    },
    "sameAs": [
      "https://www.facebook.com/share/1Jd9jnZjX6/",
      "https://www.instagram.com/tuahsucihomestay",
      "https://www.tiktok.com/@tuahsucihomestay"
    ]
  };

  // Website Schema
  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "Tuah Suci Homestay",
    "url": SITE_URL,
    "description": "Homestay mewah di Kedah dengan kolam renang dan pemandangan indah",
    "publisher": {
      "@type": "Organization",
      "name": "Tuah Suci Homestay"
    },
    "potentialAction": {
      "@type": "SearchAction",
      "target": {
        "@type": "EntryPoint",
        "urlTemplate": `${SITE_URL}/?q={search_term_string}`
      },
      "query-input": "required name=search_term_string"
    }
  };

  // Breadcrumb Schema
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": SITE_URL
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Homestay Kedah",
        "item": `${SITE_URL}/#facilities`
      }
    ]
  };

  const schemas = [localBusinessSchema, organizationSchema, websiteSchema];
  const allSchemas = type === 'homepage' ? [...schemas, breadcrumbSchema] : schemas;

  return (
    <>
      {allSchemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
    </>
  );
}
