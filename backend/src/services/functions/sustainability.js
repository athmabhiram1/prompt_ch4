import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DATA_DIR = join(__dirname, '..', '..', 'data')

const ecoTransitTool = {
  name: 'getEcoTransitInfo',
  description:
    'Provide low-carbon transit alternatives (metro, train, electric shuttles, walking) and calculate carbon footprint offset metrics compared to driving a standard gasoline vehicle.',
  parameters: {
    type: 'object',
    properties: {
      venueId: {
        type: 'string',
        description:
          'The ID of the venue (e.g. toronto, vancouver, mexico-city, new-york-nj, los-angeles)',
      },
      distanceKm: {
        type: 'number',
        description: 'Estimated travel distance to the stadium in kilometers.',
      },
      from: { type: 'string', description: 'Optional: travel starting point/neighborhood.' },
    },
    required: ['venueId', 'distanceKm'],
  },
}

// Emissions factors in grams of CO2 per kilometer
const EMISSION_FACTORS = {
  gas_vehicle: 180, // Baseline: private gas car
  ev_rideshare: 45, // Electric rideshare
  train: 25, // Commuter Rail
  metro: 20, // Metro / SkyTrain / Subway
  electric_shuttle: 12, // Tournament EV Shuttle
  bike_walk: 0, // Biking / walking
}

/**
 * Handles the getEcoTransitInfo tool call.
 * Calculates carbon footprint for various transit options and offsets.
 * @param {object} args
 * @returns {Promise<object>}
 */
async function ecoTransitHandler(args) {
  const { venueId, distanceKm, from } = args
  const cleanVenue = venueId.toLowerCase()

  try {
    const venuesReal = JSON.parse(await readFile(join(DATA_DIR, 'venues_real.json'), 'utf-8'))
    const venue = venuesReal.find((v) => v.id.toLowerCase() === cleanVenue)

    if (!venue) {
      return { error: `Venue ${venueId} not found` }
    }

    const distance = parseFloat(distanceKm)
    if (isNaN(distance) || distance <= 0) {
      return { error: 'Travel distance must be a positive number.' }
    }

    const baselineEmissions = Math.round(distance * EMISSION_FACTORS.gas_vehicle)

    const transitModes = [
      {
        mode: 'Walking/Biking',
        type: 'bike_walk',
        emissionsGrams: 0,
        offsetGrams: baselineEmissions,
        points: Math.round(baselineEmissions / 10),
        recommendation:
          'Perfect for local fans! 100% emission-free and the healthiest way to experience the match day atmosphere.',
      },
      {
        mode: 'FIFA EV Shuttle (Electric Shuttle)',
        type: 'electric_shuttle',
        emissionsGrams: Math.round(distance * EMISSION_FACTORS.electric_shuttle),
        offsetGrams: Math.round(
          distance * (EMISSION_FACTORS.gas_vehicle - EMISSION_FACTORS.electric_shuttle),
        ),
        points: Math.round(
          (distance * (EMISSION_FACTORS.gas_vehicle - EMISSION_FACTORS.electric_shuttle)) / 10,
        ),
        recommendation:
          'Use the official tournament electric shuttle service. Powered by clean energy with dedicated lanes.',
      },
      {
        mode: 'Metro / Light Rail / SkyTrain',
        type: 'metro',
        emissionsGrams: Math.round(distance * EMISSION_FACTORS.metro),
        offsetGrams: Math.round(distance * (EMISSION_FACTORS.gas_vehicle - EMISSION_FACTORS.metro)),
        points: Math.round(
          (distance * (EMISSION_FACTORS.gas_vehicle - EMISSION_FACTORS.metro)) / 10,
        ),
        recommendation:
          'Fast and high capacity. Highly recommended to bypass match-day road congestion.',
      },
      {
        mode: 'EV Rideshare / Taxi',
        type: 'ev_rideshare',
        emissionsGrams: Math.round(distance * EMISSION_FACTORS.ev_rideshare),
        offsetGrams: Math.round(
          distance * (EMISSION_FACTORS.gas_vehicle - EMISSION_FACTORS.ev_rideshare),
        ),
        points: Math.round(
          (distance * (EMISSION_FACTORS.gas_vehicle - EMISSION_FACTORS.ev_rideshare)) / 10,
        ),
        recommendation:
          'Suitable if direct public transit is unavailable. Choose green vehicle classes in ride apps.',
      },
      {
        mode: 'Standard Private Gas Car (Baseline)',
        type: 'gas_vehicle',
        emissionsGrams: baselineEmissions,
        offsetGrams: 0,
        points: 0,
        recommendation:
          'Not recommended. High emissions and severe parking delays are expected around the venue.',
      },
    ]

    // If travel distance is too far for walking/biking (e.g. > 10km), remove it from suggestions or tag it as strenuous
    const finalModes =
      distance > 10 ? transitModes.filter((m) => m.type !== 'bike_walk') : transitModes

    return {
      venueId: cleanVenue,
      venueName: venue.name,
      city: venue.city,
      distanceKm: distance,
      from: from || 'current location',
      baselineGasCarEmissionsGrams: baselineEmissions,
      alternatives: finalModes.map((m) => ({
        modeName: m.mode,
        emissionsKg: parseFloat((m.emissionsGrams / 1000).toFixed(2)),
        carbonSavedKg: parseFloat((m.offsetGrams / 1000).toFixed(2)),
        greenPointsEarned: m.points,
        advice: m.recommendation,
      })),
      sustainabilityTip:
        'Transport accounts for 87% of the total carbon emissions of the FIFA World Cup 2026. Choosing public transit or green shuttles directly supports the tournament objective to be the first net-zero World Cup in history.',
    }
  } catch (err) {
    return { error: err.message }
  }
}

export { ecoTransitTool, ecoTransitHandler }
