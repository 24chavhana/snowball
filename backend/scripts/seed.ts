/**
 * Seeds simulated TransportOptions catalogue into DynamoDB.
 * Usage: TRANSPORT_OPTIONS_TABLE=TransportOptions AWS_REGION=ap-south-1 npm run seed
 */
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { BatchWriteCommand, DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

const REGION = process.env.AWS_REGION || 'ap-south-1';
const TABLE = process.env.TRANSPORT_OPTIONS_TABLE || 'TransportOptions';
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }));

const ITEMS = [
  // Demo corridor (Lucknow -> Jaipur)
  { routeKey: 'LUCKNOW#JAIPUR', optionId: 'opt-train-1', mode: 'train', label: 'Alternative train', fare: 1800, arrives: '17:30' },
  { routeKey: 'LUCKNOW#JAIPUR', optionId: 'opt-flight-1', mode: 'flight', label: 'Flight', fare: 4500, arrives: '16:30' },
  { routeKey: 'LUCKNOW#JAIPUR', optionId: 'opt-bus-1', mode: 'bus', label: 'Bus', fare: 900, arrives: '18:15' },
  // Generic simulated fallbacks for additional corridors
  { routeKey: 'DELHI#JAIPUR', optionId: 'opt-train-dj', mode: 'train', label: 'Alternative train', fare: 1400, arrives: '17:15' },
  { routeKey: 'DELHI#JAIPUR', optionId: 'opt-flight-dj', mode: 'flight', label: 'Flight', fare: 4200, arrives: '16:20' },
  { routeKey: 'DELHI#JAIPUR', optionId: 'opt-bus-dj', mode: 'bus', label: 'Bus', fare: 850, arrives: '18:20' },
  { routeKey: 'MUMBAI#BENGALURU', optionId: 'opt-train-mb', mode: 'train', label: 'Alternative train', fare: 2100, arrives: '17:20' },
  { routeKey: 'MUMBAI#BENGALURU', optionId: 'opt-flight-mb', mode: 'flight', label: 'Flight', fare: 4900, arrives: '16:10' },
  { routeKey: 'MUMBAI#BENGALURU', optionId: 'opt-bus-mb', mode: 'bus', label: 'Bus', fare: 1200, arrives: '18:45' },
];

async function run() {
  console.log(`Seeding ${ITEMS.length} simulated transport options into ${TABLE} (${REGION})...`);
  await ddb.send(
    new BatchWriteCommand({
      RequestItems: {
        [TABLE]: ITEMS.map((item) => ({ PutRequest: { Item: { ...item, simulated: true } } })),
      },
    }),
  );
  console.log('Seed complete.');
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
