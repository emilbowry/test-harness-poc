// Run the unchanged Pulumi application against a loopback resource monitor.
// The monitor supplies provider responses and records every registration.
// It has no knowledge of the conformance assertions or expected alarms.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"os"
	"os/exec"
	"sync"

	rpc "github.com/pulumi/pulumi/sdk/v3/proto/go"
	"google.golang.org/grpc"
	"google.golang.org/protobuf/types/known/emptypb"
	"google.golang.org/protobuf/types/known/structpb"
)

type registration struct {
	Kind   string         `json:"kind"`
	Name   string         `json:"name"`
	ARN    string         `json:"arn"`
	Inputs map[string]any `json:"inputs"`
}

type monitor struct {
	rpc.UnimplementedResourceMonitorServer
	rpc.UnimplementedEngineServer
	mu        sync.Mutex
	resources []registration
}

func (*monitor) Log(_ context.Context, req *rpc.LogRequest) (*emptypb.Empty, error) {
	fmt.Fprintln(os.Stderr, req.GetMessage())
	return &emptypb.Empty{}, nil
}

func (*monitor) SupportsFeature(context.Context, *rpc.SupportsFeatureRequest) (*rpc.SupportsFeatureResponse, error) {
	return &rpc.SupportsFeatureResponse{HasSupport: false}, nil
}

func (*monitor) Invoke(_ context.Context, req *rpc.ResourceInvokeRequest) (*rpc.InvokeResponse, error) {
	results := map[string]map[string]any{
		"aws:index/getRegion:getRegion":                       {"name": "eu-west-2", "id": "eu-west-2"},
		"aws:index/getCallerIdentity:getCallerIdentity":       {"accountId": "123456789012", "arn": "arn:local:caller", "userId": "fixture"},
		"aws:index/getAvailabilityZones:getAvailabilityZones": {"names": []any{"eu-west-2a", "eu-west-2b", "eu-west-2c"}},
	}
	value, ok := results[req.GetTok()]
	if !ok {
		return nil, fmt.Errorf("unsupported provider lookup %s", req.GetTok())
	}
	result, err := structpb.NewStruct(value)
	return &rpc.InvokeResponse{Return: result}, err
}

func (m *monitor) RegisterResource(_ context.Context, req *rpc.RegisterResourceRequest) (*rpc.RegisterResourceResponse, error) {
	name, kind := req.GetName(), req.GetType()
	urn := "urn:pulumi:" + os.Getenv("PULUMI_STACK") + "::trial::" + kind + "::" + name
	inputs := req.GetObject().AsMap()
	arn := "arn:mock:" + kind + ":" + name
	m.mu.Lock()
	m.resources = append(m.resources, registration{kind, name, arn, inputs})
	m.mu.Unlock()
	// Stable mock identities let downstream references resolve independently
	// of the names and registration order chosen by the application.
	props := req.GetObject().AsMap()
	for key, value := range map[string]string{"arn": arn, "name": name, "streamArn": arn + "/stream",
		"domainName": name + ".example.test", "dnsName": name + ".example.test", "executionArn": arn + "/execute",
		"repositoryUrl": "example.test/" + name, "bucket": name, "rootResourceId": name + "-root",
		"invokeArn": arn + "/invoke", "url": "https://" + name + ".example.test", "arnSuffix": name} {
		if _, present := props[key]; !present {
			props[key] = value
		}
	}
	out, err := structpb.NewStruct(props)
	return &rpc.RegisterResourceResponse{Urn: urn, Id: name, Object: out}, err
}

func (*monitor) RegisterResourceOutputs(context.Context, *rpc.RegisterResourceOutputsRequest) (*emptypb.Empty, error) {
	return &emptypb.Empty{}, nil
}
func (*monitor) SignalAndWaitForShutdown(context.Context, *emptypb.Empty) (*emptypb.Empty, error) {
	return &emptypb.Empty{}, nil
}

func run() error {
	if len(os.Args) != 2 {
		return fmt.Errorf("expected a compiled Pulumi program")
	}
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return err
	}
	defer listener.Close()
	service := &monitor{}
	server := grpc.NewServer()
	rpc.RegisterEngineServer(server, service)
	rpc.RegisterResourceMonitorServer(server, service)
	go server.Serve(listener)
	defer server.Stop()
	address := listener.Addr().String()
	program := exec.Command(os.Args[1])
	program.Stdout, program.Stderr = os.Stderr, os.Stderr
	program.Env = []string{"PULUMI_PROJECT=trial", "PULUMI_STACK=" + os.Getenv("PULUMI_STACK"),
		"PULUMI_CONFIG=" + os.Getenv("PULUMI_CONFIG"), "PULUMI_DRY_RUN=true",
		"PULUMI_MONITOR=" + address, "PULUMI_ENGINE=" + address, "PULUMI_PARALLEL=4",
		"TMPDIR=" + os.Getenv("TMPDIR"), "HOME=" + os.Getenv("PROJECT_LOCAL_HOME")}
	if err = program.Run(); err != nil {
		return err
	}
	service.mu.Lock()
	defer service.mu.Unlock()
	return json.NewEncoder(os.Stdout).Encode(service.resources)
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
