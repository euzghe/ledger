package com.ozge.ledger.hold;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/holds")
public class HoldController {

    private final HoldService holdService;

    public HoldController(HoldService holdService) {
        this.holdService = holdService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public HoldResponse create(@Valid @RequestBody HoldRequest request) {
        Hold hold = holdService.create(request.accountId(), request.toAccountId(),
                request.amount(), request.ttlOrDefault());
        return HoldResponse.from(hold);
    }

    @PostMapping("/{id}/capture")
    public HoldResponse capture(@PathVariable UUID id) {
        return HoldResponse.from(holdService.capture(id));
    }

    @PostMapping("/{id}/void")
    public HoldResponse voidHold(@PathVariable UUID id) {
        return HoldResponse.from(holdService.voidHold(id));
    }
    @GetMapping
    public java.util.List<HoldResponse> list() {
        return holdService.list().stream().map(HoldResponse::from).toList();
    }
    @GetMapping("/{id}")
    public HoldResponse get(@PathVariable UUID id) {
        return HoldResponse.from(holdService.get(id));
    }
}