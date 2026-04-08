const axios = require('axios');
const { parseStringPromise } = require('xml2js');
const { TextDecoder } = require('util');
const { DateTime } = require('luxon');

const WEEK_THIS_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.xml';
const WEEK_NEXT_URL = 'https://nfs.faireconomy.media/ff_calendar_nextweek.xml';
const decoder = new TextDecoder('windows-1252');
const FEED_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Accept': 'application/xml,text/xml,*/*;q=0.9'
};
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const calendarCache = new Map(); // key -> { events, fetchedAt }

function formatDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function parseFeedDate(dateStr) {
    if (!dateStr) return null;
    const [month, day, year] = dateStr.split('-').map(num => parseInt(num, 10));
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
}

function sanitizeTimeLabel(rawTime) {
    if (!rawTime) {
        console.log(`[TIME PARSE] rawTime is null/undefined`);
        return null;
    }
    const trimmed = rawTime.trim();
    const lower = trimmed.toLowerCase();
    if (lower === 'all day' || lower === 'tentative' || lower === '') {
        console.log(`[TIME PARSE] "${rawTime}" is all day/tentative/empty`);
        return null;
    }
    if (lower === 'midnight') return '12:00am';
    if (lower === 'noon') return '12:00pm';
    
    // Handle 24h format (e.g., "19:00" or "19:00:00")
    const twentyFourHourMatch = lower.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (twentyFourHourMatch) {
        const hours = parseInt(twentyFourHourMatch[1], 10);
        const minutes = twentyFourHourMatch[2];
        // Convert to 12h format for parsing
        let result;
        if (hours < 12) {
            result = `${hours}:${minutes}am`;
        } else if (hours === 12) {
            result = `12:${minutes}pm`;
        } else {
            result = `${hours - 12}:${minutes}pm`;
        }
        console.log(`[TIME PARSE] Converted "${rawTime}" to "${result}"`);
        return result;
    }
    
    // Standard 12h format cleanup - handle "2:00am" -> "2:00AM"
    const result = trimmed
        .replace(/\./g, '')
        .replace(/\s+/g, '')
        .toUpperCase();
    console.log(`[TIME PARSE] Formatted "${rawTime}" to "${result}"`);
    return result;
}

function parseEventDateTime(dateStr, timeStr) {
    const sanitized = sanitizeTimeLabel(timeStr);
    if (!dateStr || !sanitized) {
        console.log(`[DATETIME PARSE] Missing data: dateStr="${dateStr}" sanitized="${sanitized}"`);
        return null;
    }
    const sourceZone = 'UTC';
    const fullString = `${dateStr} ${sanitized}`;
    
    // Try multiple time formats
    const formats = [
        'MM-dd-yyyy h:mma',   // 7:00PM
        'MM-dd-yyyy ha',      // 7PM
        'MM-dd-yyyy H:mm',    // 19:00 (24h format)
        'MM-dd-yyyy HH:mm',   // 19:00 (24h with leading zero)
    ];
    
    for (const fmt of formats) {
        const dt = DateTime.fromFormat(fullString, fmt, { zone: sourceZone });
        if (dt.isValid) {
            console.log(`[DATETIME PARSE] Success: "${fullString}" with format "${fmt}"`);
            return dt;
        }
    }
    
    console.log(`[DATETIME PARSE] Failed to parse: "${fullString}" with any format`);
    return null;
}

function extractValue(node) {
    if (node === undefined || node === null) return null;
    if (typeof node === 'object' && '_' in node) return node._ || null;
    if (typeof node === 'string') return node.trim();
    return null;
}

async function fetchWeeklyEvents(url, attempt = 1) {
    try {
        const response = await axios.get(url, { responseType: 'arraybuffer', headers: FEED_HEADERS, timeout: 10000 });
        const xmlContent = decoder.decode(Buffer.from(response.data));

        const parsed = await parseStringPromise(xmlContent, {
            explicitArray: false,
            trim: true,
            mergeAttrs: true
        });

        if (!parsed || !parsed.weeklyevents) {
            return [];
        }

        const rawEvents = parsed.weeklyevents.event || [];
        const eventsArray = Array.isArray(rawEvents) ? rawEvents : [rawEvents];

        return eventsArray.map(event => {
            const dateStr = extractValue(event.date);
            const eventDate = parseFeedDate(dateStr);
            const isoDate = eventDate ? formatDateKey(eventDate) : null;
            const eventTimeStr = extractValue(event.time);
            const eventDateTime = parseEventDateTime(dateStr, eventTimeStr);
            
            // Debug logging for high impact events
            const impact = (extractValue(event.impact) || 'Low').toLowerCase();
            if (impact === 'high' || impact === 'medium') {
                if (!eventDateTime) {
                    console.log(`[XML PARSE] ❌ High/Medium event WITHOUT datetime: "${extractValue(event.title)}" - date:"${dateStr}" time:"${eventTimeStr}"`);
                } else {
                    console.log(`[XML PARSE] ✅ High/Medium event WITH datetime: "${extractValue(event.title)}" - ${eventDateTime.toUTC().toISO()}`);
                }
            }

            return {
                date: isoDate,
                rawDate: dateStr || '',
                time: eventTimeStr || 'All Day',
                country: extractValue(event.country) || 'ALL',
                impact: impact,
                event: extractValue(event.title) || 'Unknown event',
                actual: extractValue(event.actual),
                estimate: extractValue(event.forecast),
                prev: extractValue(event.previous),
                url: extractValue(event.url),
                eventDateTimeUtc: eventDateTime ? eventDateTime.toUTC().toISO() : null,
            };
        }).filter(event => Boolean(event.date));
    } catch (error) {
        if (error.response && error.response.status === 429 && attempt < 5) {
            const retryAfter = Number(error.response.headers?.['retry-after']);
            let delay = !isNaN(retryAfter) ? retryAfter * 1000 : 1500 * attempt;
            delay = Math.min(delay, 10000); // cap to 10 seconds to avoid long hangs
            console.warn(`[XML FEED] 429 received. Waiting ${delay}ms before retry ${attempt + 1}.`);
            await new Promise(res => setTimeout(res, delay));
            return fetchWeeklyEvents(url, attempt + 1);
        }
        throw error;
    }
}

async function getEconomicCalendar(targetDate = new Date(), fetcher = fetchWeeklyEvents) {
    const todayKey = formatDateKey(targetDate);
    const cached = calendarCache.get(todayKey);
    try {
        if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
            return cached.events;
        }
        const weekPromises = [fetcher(WEEK_THIS_URL)];

        // If today is near the end of the week, also fetch next week's data for robustness
        if (targetDate.getDay() >= 5) {
            weekPromises.push(fetcher(WEEK_NEXT_URL));
        }

        const weeklyData = await Promise.allSettled(weekPromises);
        weeklyData.forEach((result, index) => {
            if (result.status === 'rejected') {
                const which = index === 0 ? 'this week' : 'next week';
                console.error(`[XML FEED] Failed to fetch ${which}:`, result.reason?.message || result.reason);
            }
        });
        const combinedEvents = weeklyData
            .filter(result => result.status === 'fulfilled')
            .flatMap(result => result.value);

        const filteredEvents = combinedEvents.filter(event => event.date === todayKey);
        console.log(`[XML FEED] Retrieved ${combinedEvents.length} total events, ${filteredEvents.length} for ${todayKey}.`);
        
        // Debug: check if filtered events have datetime
        const highMediumEvents = filteredEvents.filter(e => e.impact === 'high' || e.impact === 'medium');
        highMediumEvents.forEach(event => {
            console.log(`[XML FEED] Filtered event: "${event.event}" - has datetime: ${event.eventDateTimeUtc ? 'YES' : 'NO'}`);
        });
        
        calendarCache.set(todayKey, { events: filteredEvents, fetchedAt: Date.now() });
        return filteredEvents;
    } catch (error) {
        console.error('Error fetching Forex Factory XML feed:', error.message);
        if (cached) {
            console.warn('[XML FEED] Returning cached data due to fetch error.');
            return cached.events;
        }
        return null;
    }
}

function clearCalendarCache() {
    calendarCache.clear();
}

module.exports = {
    getEconomicCalendar,
    fetchWeeklyEvents,
    sanitizeTimeLabel,
    parseEventDateTime,
    formatDateKey,
    parseFeedDate,
    clearCalendarCache
};
