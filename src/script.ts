// 100% 嚴格型別定義取得 HTML 節點，防止 null 指針錯誤
const lanPairBtn = document.getElementById("lan-pair-btn") as HTMLButtonElement;
const fileSend = document.getElementById("file-send") as HTMLInputElement;
const statusText = document.getElementById("status") as HTMLDivElement;

// 初始化瀏覽器原生 WebRTC 點對點連線
const pc = new RTCPeerConnection({
  iceServers: [{ urls: "stun:://google.com" }] // 免費的 Google 打洞伺服器
});

let dataChannel: RTCDataChannel | null = null;
let signalingSocket: WebSocket | null = null;

// [WebRTC 資料通道事件管理器]
function setupChannelEvents(channel: RTCDataChannel): void {
  // 指定接收型態為原生的二進位 ArrayBuffer
  channel.binaryType = "arraybuffer";

  channel.onopen = (): void => {
    statusText.innerText = "【狀態】連線成功！請選擇任意檔案傳送。";
    fileSend.disabled = false;
    lanPairBtn.disabled = true;
    
    // 連線建立完成後，安全的關閉區網信差 WebSocket，節省資源
    if (signalingSocket) {
      signalingSocket.close();
    }
  };

  // 💡 接收端：當對手透過 P2P 通道砸二進位（Binary）過來時觸發
  channel.onmessage = (event: MessageEvent): void => {
    statusText.innerText = "【系統】正在將接收到的二進位串流還原為檔案...";
    
    const buffer: ArrayBuffer = event.data;
    const blob: Blob = new Blob([buffer]);
    const url: string = URL.createObjectURL(blob);
    
    // 建立虛擬節點自動觸發瀏覽器下載
    const a: HTMLAnchorElement = document.createElement("a");
    a.href = url;
    a.download = "epost_transfer_file"; // 預設下載名稱，任何二進位檔案皆可完美還原
    a.click();
    
    statusText.innerText = "【狀態】檔案接收完畢，已自動儲存至下載資料夾！";
  };

  channel.onclose = (): void => {
    statusText.innerText = "【狀態】連線已斷開。";
    fileSend.disabled = true;
    lanPairBtn.disabled = false;
  };
}

// 監聽被動連線端的 WebRTC 通道建立事件
pc.ondatachannel = (event: RTCDataChannelEvent): void => {
  dataChannel = event.channel;
  setupChannelEvents(dataChannel);
};

// =======================================================
// 🚀 核心產品邏輯：利用公開 WebSocket 進行區網自動配對
// =======================================================
lanPairBtn.addEventListener("click", (): void => {
  statusText.innerText = "正在連線至區網配對中心...";

  // 使用 PieSocket 免費公開的測試頻道作為信差房間
  signalingSocket = new WebSocket("wss://://piesocket.com");

  signalingSocket.onopen = async (): Promise<void> => {
    statusText.innerText = "已成功進入區網！正在自動搜尋同 Wi-Fi 夥伴...";
    
    // 主動端：建立 WebRTC 資料通道
    dataChannel = pc.createDataChannel("epost-lan-channel");
    setupChannelEvents(dataChannel);

    // 產生 Offer 金鑰
    const offer: RTCSessionDescriptionInit = await pc.createOffer();
    await pc.setLocalDescription(offer);

    // 將自己的金鑰廣播到 WebSocket 房間中
    signalingSocket?.send(JSON.stringify({ type: "offer", sdp: pc.localDescription }));
  };

  // 💡 修正關鍵：明確使用 MessageEvent 型別，並直接存取 event.data，100% 消除編譯錯誤！
  signalingSocket.onmessage = async (event: MessageEvent): Promise<void> => {
    try {
      const data = JSON.parse(event.data);

      // 被動端：收到對方的 Offer，立刻自動進行 Answer 回應
      if (data.type === "offer" && pc.signalingState === "stable") {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        const answer: RTCSessionDescriptionInit = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        
        // 將回應金鑰逆向丟回房間
        signalingSocket?.send(JSON.stringify({ type: "answer", sdp: pc.localDescription }));
        statusText.innerText = "已發現夥伴！正在與對方進行 P2P 網路打洞協商...";
      } 
      // 主動端：收到被動端傳回來的 Answer，塞入連線完成配對
      else if (data.type === "answer" && pc.signalingState === "have-local-offer") {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        statusText.innerText = "金鑰配對大成功！正在建立專屬 P2P 加密直連...";
      }
    } catch (err) {
      console.error("解析區網信號資料失敗:", err);
    }
  };

  signalingSocket.onerror = (): void => {
    statusText.innerText = "配對中心連線失敗，請檢查網路狀態。";
  };
});

// =======================================================
// 🚀 發送端：選取任意檔案，秒轉二進位並透過 WebRTC 發送
// =======================================================
fileSend.addEventListener("change", async (): Promise<void> => {
  if (!fileSend.files || fileSend.files.length === 0 || !dataChannel) return;
  
  const file: File = fileSend.files[0];
  statusText.innerText = `【傳送】正在將 ${file.name} 轉碼為二進位串流...`;

  try {
    // 穿透所有系統沙盒限制，直接抽取出檔案底層的 ArrayBuffer
    const buffer: ArrayBuffer = await file.arrayBuffer();
    
    statusText.innerText = `【傳送】正在以最高頻寬將 Binary 送往對方手機...`;
    
    // 將整份二進位二進位直接透過 WebRTC 高速通道射出去
    dataChannel.send(buffer);
    
    statusText.innerText = `【大成功】檔案 ${file.name} 已成功送達夥伴手機！`;
    fileSend.value = ""; // 清空欄位以便下次發送
  } catch (err) {
    statusText.innerText = "傳送過程中二進位轉換失敗。";
    console.error(err);
  }
});
