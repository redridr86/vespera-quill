use serde::Serialize;
use std::collections::HashMap;

#[derive(Serialize)]
struct ProxyResponse {
    status: u16,
    body: String,
}

#[tauri::command]
async fn proxy_fetch(
    url: String,
    method: String,
    headers: HashMap<String, String>,
    body: Option<String>,
) -> Result<ProxyResponse, String> {
    let client = reqwest::Client::new();
    let mut request = match method.to_uppercase().as_str() {
        "POST" => client.post(&url),
        "PUT" => client.put(&url),
        "PATCH" => client.patch(&url),
        "DELETE" => client.delete(&url),
        _ => client.get(&url),
    };
    for (key, value) in headers {
        request = request.header(key, value);
    }
    if let Some(payload) = body {
        request = request.body(payload);
    }
    let response = request.send().await.map_err(|err| err.to_string())?;
    let status = response.status().as_u16();
    let body = response.text().await.map_err(|err| err.to_string())?;
    Ok(ProxyResponse { status, body })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![proxy_fetch])
        .run(tauri::generate_context!())
        .expect("error while running Vespera Quill");
}
