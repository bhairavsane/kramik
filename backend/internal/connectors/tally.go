package connectors

import (
	"encoding/xml"
	"fmt"
	"net/http"
	"time"
)

type TallyVoucher struct {
	VoucherID   string `json:"voucher_id"`
	VoucherType string `json:"voucher_type"`
	PlantCode   string `json:"plant_code"`
	PartSKU     string `json:"part_sku"`
	Quantity    int    `json:"quantity"`
	ReferenceID string `json:"reference_id"`
	XMLPayload  string `json:"xml_payload"`
	GeneratedAt string `json:"generated_at"`
}

type tallyEnvelope struct {
	XMLName xml.Name `xml:"ENVELOPE"`
	Header  struct {
		TallyRequest string `xml:"TALLYREQUEST"`
	} `xml:"HEADER"`
	Body struct {
		Voucher struct {
			VchType   string `xml:"VCHTYPE,attr"`
			Date      string `xml:"DATE"`
			Narration string `xml:"NARRATION"`
			StockItem string `xml:"STOCKITEMNAME"`
			BilledQty int    `xml:"BILLEDQTY"`
		} `xml:"IMPORTDATA>REQUESTDATA>TALLYMESSAGE>VOUCHER"`
	} `xml:"BODY"`
}

// TallyClient generates Tally Prime XML/JSON Stock Journal & Material Outward vouchers.
type TallyClient struct {
	mode string
	http *http.Client
}

func NewTallyClient(mode string, httpClient *http.Client) *TallyClient {
	return &TallyClient{mode: mode, http: httpClient}
}

func (t *TallyClient) BuildMaterialOutwardVoucher(plantCode, partSKU string, qty int, refID string) (TallyVoucher, error) {
	now := time.Now().UTC()
	var env tallyEnvelope
	env.Header.TallyRequest = "Import Data"
	env.Body.Voucher.VchType = "Stock Journal"
	env.Body.Voucher.Date = now.Format("20060102")
	env.Body.Voucher.Narration = fmt.Sprintf("Kramik Voice Dispatch %s | Plant %s", refID, plantCode)
	env.Body.Voucher.StockItem = partSKU
	env.Body.Voucher.BilledQty = qty

	raw, err := xml.MarshalIndent(env, "", "  ")
	if err != nil {
		return TallyVoucher{}, err
	}
	return TallyVoucher{
		VoucherID:   fmt.Sprintf("TALLY-SJ-%d", now.Unix()%100000),
		VoucherType: "Stock Journal",
		PlantCode:   plantCode,
		PartSKU:     partSKU,
		Quantity:    qty,
		ReferenceID: refID,
		XMLPayload:  string(raw),
		GeneratedAt: now.Format(time.RFC3339),
	}, nil
}
