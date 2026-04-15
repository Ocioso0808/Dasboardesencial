import axios from 'axios';

/**
 * Google Sheets Data Service
 * Fetches data from a public Google Sheet using the Google Visualization API.
 * Returns data as an array of objects where keys are column headers.
 */
const GOOGLE_SHEET_ID = '1vU7F39V139C5p6aX9fL2w8wY1-N3n_7UaLpP_qQ7kY'; // This will be updated if the user provides a different link
const SHEET_NAME = 'Productos e insumos - Hoja 1';

export const fetchSheetData = async (sheetId = GOOGLE_SHEET_ID, sheetName = SHEET_NAME) => {
  try {
    const query = encodeURIComponent(`select *`);
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=${sheetName}&tq=${query}`;

    const response = await axios.get(url);
    const text = response.data;

    // The Google Visualization API returns a JSON-like string that starts with a prefix
    // We need to remove the prefix '/* google.visualization.Query.setResponse(' and the trailing ');'
    const jsonString = text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1);
    const data = JSON.parse(jsonString);

    const cols = data.cols;
    const rows = data.rows;

    const result = rows.map(row => {
      const obj = {};
      row.c.forEach((cell, index) => {
        const colName = cols[index]?.label || `col_${index}`;
        // cell.v is the value, cell.f is the formatted value
        obj[colName] = cell ? (cell.v !== null ? cell.v : '') : '';
      });
      return obj;
    });

    return result;
  } catch (error) {
    console.error('Error fetching Google Sheet data:', error);
    throw error;
  }
};

export const saveLocalBackup = (key, data) => {
  localStorage.setItem(key, JSON.stringify(data));
};

export const getLocalBackup = (key) => {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : null;
};
