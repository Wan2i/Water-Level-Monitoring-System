const API_BASE_URL = "http://localhost/water-monitoring/backend/api";

export async function getLatestReading() {
    const response = await fetch(
        `${API_BASE_URL}/readings/latest.php`
    );

    if (!response.ok) {
        throw new Error("Failed to fetch water level");
    }

    return response.json();
}