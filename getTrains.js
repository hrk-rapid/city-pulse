const fs = require("node:fs");

const timeToMinutes = (time) => {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
}

const getTrains = async() => {
    const apikey = process.env.ODPT_API_KEY;
    if (!apikey) {
        throw new Error("環境変数 ODPT_API_KEY が設定されていません");
        
    }

    const url = new URL("https://api.odpt.org/api/v4/odpt:TrainTimetable");

    url.searchParams.set("acl:consumerKey", apikey);
    url.searchParams.set("odpt:operator", "odpt.Operator:MIR");

    try{
        const response = await fetch(url);
        if(!response.ok){
            console.log("エラー内容: ", await response.text());
            throw new Error("HTTPエラー: " + response.status);
        }

        const data = await response.json();

        const stationData = JSON.parse(
            fs.readFileSync("stations.json", "utf8")
        );
        console.log("駅データ数: ", stationData.length);

        const latitudes = stationData.map(station => station["geo:lat"]);
        const longitudes = stationData.map(station => station["geo:long"]);

        const minLatitude = Math.min(...latitudes);
        const maxLatitude = Math.max(...latitudes);
        const minLongitude = Math.min(...longitudes);
        const maxLongitude = Math.max(...longitudes);


        fs.writeFileSync("trains.json", JSON.stringify(data, null, 2));

        console.log("取得したデータ数: ", data.length);
        const train = data[0];
        console.log("列車番号:", train["odpt:trainNumber"]);
        const timetable = train["odpt:trainTimetableObject"];

        const currentTime = "07:10";
        for(let i = 0; i < timetable.length - 1; i++){
            const current = timetable[i];
            const next = timetable[i+1];

            const startTime = current["odpt:departureTime"];
            const endTime = next["odpt:arrivalTime"] ?? next["odpt:departureTime"];

            if(startTime <= currentTime && currentTime < endTime){
                console.log("現在の駅間: ");
                console.log(current["odpt:departureStation"]);
                console.log("↓");
                console.log(next["odpt:arrivalStation"] ?? next["odpt:departureStation"]);

                const start = timeToMinutes(startTime);
                const end = timeToMinutes(endTime);
                const now = timeToMinutes(currentTime);

                const progress = (now - start) / (end - start);

                console.log("進行割合: ", progress);
                console.log("進行率: ", (progress * 100).toFixed(1) + "%");


                const startStationId = current["odpt:departureStation"];
                const endStationId =
                    next["odpt:arrivalStation"] ?? next["odpt:departureStation"];

                const startStation = stationData.find(
                    station => station["owl:sameAs"] === startStationId
                );

                const endStation = stationData.find(
                    station => station["owl:sameAs"] === endStationId
                );

                console.log("出発駅の緯度・経度:",
                    startStation?.["geo:lat"], startStation?.["geo:long"]);

                console.log("到着駅の緯度・経度:",
                    endStation?.["geo:lat"], endStation?.["geo:long"]);

                
                const canvasWidth = 800;
                const canvasHeight = 600;
                const margin = 40;

                const toCanvasPosition = (station) => {
                    const longitude = station["geo:long"];
                    const latitude = station["geo:lat"];

                    const x = margin +
                        (longitude - minLongitude) /
                        (maxLongitude - minLongitude) *
                        (canvasWidth - margin * 2);

                    const y = margin +
                        (maxLatitude - latitude) /
                        (maxLatitude - minLatitude) *
                        (canvasHeight - margin * 2);

                    return { x, y };
                };

                const startPosition = toCanvasPosition(startStation);
                const endPosition = toCanvasPosition(endStation);

                const startX = startPosition.x;
                const startY = startPosition.y;
                const endX = endPosition.x;
                const endY = endPosition.y;
    

                const x = startX + (endX - startX) * progress;
                const y= startY + (endY - startY) * progress;

                console.log("推定X座標:", x);
                console.log("推定Y座標:", y);

                
                const trainPosition = {
                    trainNumber: train["odpt:trainNumber"],
                    time: currentTime,
                    x: x,
                    y: y
                };

                fs.writeFileSync(
                    "train-position.json",
                    JSON.stringify(trainPosition, null, 2)
                );

                console.log("列車位置を保存しました");

                break;
            }
        }

        timetable.forEach(stop => {
            console.log({
                arrivalTime: stop["odpt:arrivalTime"],
                departureTime: stop["odpt:departureTime"],
                arrivalStation: stop["odpt:arrivalStation"],
                departureStation: stop["odpt:departureStation"]
            });
        });
    }catch(error){
        console.error("取得失敗: ", error.message);
    }
};

getTrains();